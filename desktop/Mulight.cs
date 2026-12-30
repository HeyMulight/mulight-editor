using System;
using System.IO;
using System.Drawing;
using System.Reflection;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly: AssemblyTitle("沐光剪辑台")]
[assembly: AssemblyProduct("Mulight Editor")]
[assembly: AssemblyVersion("6.1.0.0")]
[assembly: AssemblyFileVersion("6.1.0.0")]
namespace Mulight {
 sealed class Desktop : Form {
    readonly WebView2 view = new WebView2();
    readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    readonly string home;
    string project = null;
    bool ready;
    FormWindowState savedState;
    Rectangle savedArea;
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int k,ref int v,int len);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [STAThread] static void Main() {
       SetProcessDPIAware();
       Application.EnableVisualStyles();
       Application.SetCompatibleTextRenderingDefault(false);
       Application.Run(new Desktop());
    }
    Desktop() {
       Text="沐光剪辑台　·　Mulight Editor 6.1";
       Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
       StartPosition=FormStartPosition.CenterScreen;
       Size=new Size(Math.Min(1440,Screen.PrimaryScreen.WorkingArea.Width),Math.Min(930,Screen.PrimaryScreen.WorkingArea.Height));
       MinimumSize=new Size(820,550);BackColor=Color.FromArgb(16,17,19);
       home=Path.GetFullPath(Path.Combine(root,"studio.html"));
       Controls.Add(view);view.Dock=DockStyle.Fill;
       Shown+=async (s,e)=>await Init();
#if SMOKE
       Opacity=0; ShowInTaskbar=false; StartPosition=FormStartPosition.Manual; Location=new Point(-6000,-5000);
#endif
    }
#if SMOKE
    protected override bool ShowWithoutActivation { get {return true;} }
#endif
    bool IsHome(string src) {
       Uri u;return Uri.TryCreate(src,UriKind.Absolute,out u)&&u.IsFile&&!u.IsUnc&&String.Equals(u.LocalPath,home,StringComparison.OrdinalIgnoreCase);
    }
    bool Allowed(string src) {
       if(IsHome(src))return true;
       Uri u;if(project==null||!Uri.TryCreate(src,UriKind.Absolute,out u)||!u.IsFile||u.IsUnc)return false;
       string p=u.LocalPath;
       return String.Equals(Path.GetDirectoryName(p),project,StringComparison.OrdinalIgnoreCase)&&
           (Path.GetFileName(p)=="审片台.html"||Path.GetFileName(p)=="沐光剪辑台.html");
    }
    void Home(){
       view.CoreWebView2.Navigate(new Uri(home).AbsoluteUri+"#desktop");
    }
    // Only the bundled studio.html may use this bridge. File names are never user paths.
    string writing, part;
    static bool Match(string s,string pattern){
       return System.Text.RegularExpressions.Regex.IsMatch(s,@"\A(?:"+pattern+@")\z");
    }
    static void Safe(string p){
       if((File.Exists(p)||Directory.Exists(p))&&(File.GetAttributes(p)&FileAttributes.ReparsePoint)!=0)
          throw new IOException("拒绝通过链接写入草稿。");
    }
    string DraftFolder(bool readOnly=false){
#if SMOKE
       var dir=Path.Combine(root,"fixture","com.lveditor.draft");Directory.CreateDirectory(dir);
#else
       var dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"JianyingPro","User Data","Projects","com.lveditor.draft");
       if(!Directory.Exists(dir))throw new IOException("未找到剪映默认草稿目录。自定义目录请用 Chrome 或 Edge 网页版选择。");
       if(!readOnly)foreach(var p in System.Diagnostics.Process.GetProcessesByName("JianyingPro")){
         p.Dispose();throw new IOException("请先保存并完全退出剪映，再点击同步。不会关闭或覆盖正在编辑的草稿。");
       }
#endif
       Safe(dir);return dir;
    }
    static byte[] Utf(string value){return System.Text.Encoding.UTF8.GetBytes(value);}
    byte[] DraftOp(string pid,string op,string rel,string payload){
       if(!Match(pid,"[a-f0-9]{20}"))throw new IOException("工程标识错误");
       // A running editor only permits a local hand-off. Never expose a write
       // to the draft through this branch, even when it is a readable project.
       if(op=="review"||op=="receipt"){
          if(!Match(rel,"[a-f0-9]{20}"))throw new IOException("请求标识错误");
          string owned=Path.Combine(DraftFolder(true),"Mulight-"+pid),mark=Path.Combine(owned,"mulight-binding.json");
          Safe(owned);Safe(mark);
          if(!File.Exists(mark))throw new IOException("找不到绑定记录");
          string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MulightEditor");
          string queue=Path.Combine(profile,"Review");
          Safe(profile);Safe(queue);Directory.CreateDirectory(queue);
          string item=Path.Combine(queue,pid+"-"+rel+".json"),receipt=item+".result";
          Safe(item);Safe(receipt);
          if(op=="receipt"){
             if(!File.Exists(receipt))return null;
             if(new FileInfo(receipt).Length>100)throw new IOException("回执异常");
             string status=File.ReadAllText(receipt);
             if(status!="verified"&&status!="blocked")throw new IOException("回执错误");
             return Utf(status);
          }
          if(payload.Length>100000)throw new IOException("变更过多，请分批核对");
          byte[] data=Convert.FromBase64String(payload);
          using(var stream=File.Open(item,FileMode.CreateNew,FileAccess.Write,FileShare.None))stream.Write(data,0,data.Length);
          return Utf("queued");
       }
       var folder=DraftFolder();
       if(op=="root")return Utf(folder.Replace('\\','/'));
       const string names=@"(?:draft_content\.json|draft_meta_info\.json|draft_cover\.jpg|mulight-binding\.json|Timelines/(?:project\.json|[0-9A-F-]{36}/draft_content\.json))";
       bool media=Match(rel,@"Media/[a-f0-9]{20}(?:-voice)?\.(?:mov|mp4|mkv|webm|m4v|wav|mp3|aac|m4a|ogg|flac|opus|aif|aiff|wma)");
       if(!media&&!Match(rel,@"(?:Mulight-backups/[0-9]{13}/)?"+names))throw new IOException("草稿文件名不受支持。");
       string dir=Path.Combine(folder,"Mulight-"+pid),file=dir;
       Safe(dir);
       if(Directory.Exists(dir)&&!File.Exists(Path.Combine(dir,"mulight-binding.json"))&&!File.Exists(Path.Combine(dir,".mulight-initializing")))
          throw new IOException("同名目录不属于当前工程。");
       foreach(string piece in rel.Split('/')){file=Path.Combine(file,piece);Safe(file);}
       if(op=="size")return Utf(File.Exists(file)?new FileInfo(file).Length.ToString():"-1");
       if(op=="read"){
          if(media||rel.StartsWith("Mulight-backups/"))throw new IOException("只可读取绑定的草稿记录。");
          if(!File.Exists(file))return null;
          if(new FileInfo(file).Length>32000000)throw new IOException("草稿记录过大，已停止。");
          return File.ReadAllBytes(file);
       }
       if(op=="start"){
          if(File.Exists(file)&&(media||rel.StartsWith("Mulight-backups/")))throw new IOException("已存在同名媒体或备份。");
          if(!Directory.Exists(dir)){
             Directory.CreateDirectory(dir);
             using(File.Open(Path.Combine(dir,".mulight-initializing"),FileMode.CreateNew)){}
          }
          Directory.CreateDirectory(Path.GetDirectoryName(file));
          part=file+"."+Guid.NewGuid().ToString("N")+".tmp";writing=file;
          using(File.Open(part,FileMode.CreateNew)){}
       }else{
          if(writing!=file||part==null)throw new IOException("写入会话已变。");
          Safe(part);
          if(op=="chunk"){
             if(payload.Length>1500000)throw new IOException("数据块过大");
             byte[] bytes=Convert.FromBase64String(payload);
             using(var stream=File.Open(part,FileMode.Append,FileAccess.Write,FileShare.None))stream.Write(bytes,0,bytes.Length);
          }else if(op=="finish"){
             if(File.Exists(file))File.Replace(part,file,null);else File.Move(part,file);
             writing=part=null;
          }else throw new IOException("未知操作");
       }
       return Utf("");
    }
    void DraftMessage(string msg,CoreWebView2 w){
       string[] args=msg.Split('|');
       if(args.Length!=6||!Match(args[1],"[a-f0-9]{20}"))return;
       string prefix="MLJ|"+args[1]+"|";
       try{
          byte[] data=DraftOp(args[2],args[3],args[4],args[5]);
          w.PostWebMessageAsString(prefix+(data==null?"none|":"ok|"+Convert.ToBase64String(data)));
       }catch(Exception ex){
          w.PostWebMessageAsString(prefix+"err|"+Convert.ToBase64String(Utf(ex.Message)));
       }
    }

    void Choose(){
       using(var dlg=new OpenFileDialog()){
         dlg.Title="选择可信沐光工程中的 工程.json、审片台.html 或 沐光剪辑台.html";
         dlg.Filter="沐光工程|工程.json;审片台.html;沐光剪辑台.html";
         dlg.CheckFileExists=true;dlg.RestoreDirectory=true;
         if(dlg.ShowDialog(this)==DialogResult.OK)OpenProject(dlg.FileName);
       }
    }
    void OpenProject(string file){
       string dir=Path.GetDirectoryName(Path.GetFullPath(file));
       string screen=Path.Combine(dir,"审片台.html"), editor=Path.Combine(dir,"沐光剪辑台.html");
       if(new Uri(file).IsUnc||!File.Exists(Path.Combine(dir,"工程.json"))||(!File.Exists(screen)&&!File.Exists(editor))){
          MessageBox.Show(this,"请选本机完整沐光工程，保留工程.json、页面和媒体文件。","沐光剪辑台");return;
       }
       project=dir;
       string target=(File.Exists(screen)&&!String.Equals(file,editor,StringComparison.OrdinalIgnoreCase))?screen:editor;
       view.CoreWebView2.Navigate(new Uri(target).AbsoluteUri);
    }
    async Task Init(){
      try{
        int dark=1;DwmSetWindowAttribute(Handle,20,ref dark,4);
        if(!File.Exists(home))throw new FileNotFoundException("未找到 studio.html，请先解压整个 ZIP。");
        string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MulightEditor","WebView");
#if SMOKE
        profile=Path.Combine(root,"temp-test-profile");
#endif
        var env=await CoreWebView2Environment.CreateAsync(null,profile);
        await view.EnsureCoreWebView2Async(env);
        var w=view.CoreWebView2;ready=true;
        w.Settings.AreHostObjectsAllowed=false;
        w.Settings.IsStatusBarEnabled=false;
        w.Settings.IsWebMessageEnabled=true;
        w.Settings.AreDevToolsEnabled=false;
        w.Settings.IsPasswordAutosaveEnabled=false;
        w.Settings.IsGeneralAutofillEnabled=false;
        w.Settings.IsZoomControlEnabled=true;
        w.NewWindowRequested+=(s,e)=>e.Handled=true;
#if SMOKE
        File.WriteAllText(Path.Combine(root,"run.log"),"LOG "+home+"\r\n");
        w.NavigationStarting+=(s,e)=>File.AppendAllText(Path.Combine(root,"run.log"),"NAV "+e.Uri+" "+Allowed(e.Uri)+"\r\n");
        w.NavigationCompleted+=(s,e)=>File.AppendAllText(Path.Combine(root,"run.log"),"END "+e.IsSuccess+" "+e.WebErrorStatus+"\r\n");
        w.ProcessFailed+=(s,e)=>File.AppendAllText(Path.Combine(root,"run.log"),"ERR "+e.ProcessFailedKind+"\r\n");
#endif
        w.NavigationStarting+=(s,e)=>{if(!Allowed(e.Uri))e.Cancel=true;};
        w.NavigationCompleted+=(s,e)=>{Text=IsHome(w.Source)?"沐光剪辑台　·　Mulight Editor 6.1":"沐光剪辑台　·　Ctrl + H 返回首页　　Ctrl + O 打开工程";};
        w.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
        w.WebResourceRequested+=(s,e)=>{
           Uri u;if(Uri.TryCreate(e.Request.Uri,UriKind.Absolute,out u)&&(u.Scheme=="https"||u.Scheme=="http"||u.IsUnc))
             e.Response=env.CreateWebResourceResponse(null,403,"Offline","");
        };
        w.WebMessageReceived+=(s,e)=>{
           if(!IsHome(e.Source)||!IsHome(w.Source))return;
           string name;try{name=e.TryGetWebMessageAsString();}catch{return;}
           if(name.StartsWith("MLJ|")){DraftMessage(name,w);return;}
           if(name=="openProject")BeginInvoke(new Action(Choose));
        };
        w.ContainsFullScreenElementChanged+=(s,e)=>{
           if(w.ContainsFullScreenElement){
             savedArea=Bounds;savedState=WindowState;WindowState=FormWindowState.Normal;
             FormBorderStyle=FormBorderStyle.None;Bounds=Screen.FromControl(this).Bounds;
           }else if(FormBorderStyle==FormBorderStyle.None){
             FormBorderStyle=FormBorderStyle.Sizable;Bounds=savedArea;WindowState=savedState;
           }
        };
        w.PermissionRequested+=(s,e)=>{
           if(e.PermissionKind==CoreWebView2PermissionKind.ClipboardRead)e.State=CoreWebView2PermissionState.Deny;
        };
        view.KeyDown+=(s,e)=>{
           if(e.Control&&e.KeyCode==Keys.H){e.Handled=true;BeginInvoke(new Action(Home));}
           if(e.Control&&e.KeyCode==Keys.O){e.Handled=true;BeginInvoke(new Action(Choose));}
        };
#if SMOKE
        await Test();
#else
        Home();
#endif
      }catch(Exception ex){
#if SMOKE
        File.WriteAllText(Path.Combine(root,"smoke.txt"),"FAIL "+ex.ToString());Environment.ExitCode=1;
#else
        MessageBox.Show(this,"无法启动桌面窗口。请完整解压程序，确认已安装 Microsoft Edge WebView2 运行时。也可用 Edge 或 Chrome 打开同目录的 studio.html。\n\n"+ex.Message,"沐光剪辑台",MessageBoxButtons.OK,MessageBoxIcon.Information);
#endif
        Close();
      }
    }
    protected override bool ProcessCmdKey(ref Message msg, Keys keyData){
       if(ready&&keyData==(Keys.Control|Keys.H)){Home();return true;}
       if(ready&&keyData==(Keys.Control|Keys.O)){Choose();return true;}
       return base.ProcessCmdKey(ref msg,keyData);
    }
#if SMOKE
    async Task Check(string test){
       for(int n=0;n<110;n++){
          await Task.Delay(140);
          if(await view.CoreWebView2.ExecuteScriptAsync("Boolean("+test+")")=="true")return;
       }
       throw new Exception("Failed: "+test+" ["+view.CoreWebView2.Source+"]");
    }
    async Task Test(){
       Home();
       await Check("document.body.classList.contains('intro') && document.querySelector('#lens path') && document.querySelectorAll('#iris path').length==96");
       await view.CoreWebView2.ExecuteScriptAsync("document.getElementById('newMulti').click()");
       await Check("document.getElementById('mtApp').open && document.querySelector('#mtApp iframe').contentDocument.querySelectorAll('.lane').length==4");
       string child="document.querySelector('#mtApp iframe').contentWindow";
       string media=Convert.ToBase64String(File.ReadAllBytes(Path.Combine(root,"test-project","media","picture.mp4")));
       await view.CoreWebView2.ExecuteScriptAsync(child+".addFiles([new File([Uint8Array.from(atob('"+media+"'),x=>x.charCodeAt(0))],'demo.mp4',{type:'video/mp4'})])");
       await Check(child+".document.querySelector('.block') && !"+child+".document.querySelector('#wait').open");
       await view.CoreWebView2.ExecuteScriptAsync(child+".document.querySelector('#sync').click()");
       await Check(child+".document.querySelector('#toolbox').open");
       File.AppendAllText(Path.Combine(root,"run.log"),await view.CoreWebView2.ExecuteScriptAsync(child+".document.querySelector('#toolbody').innerText"));
       await Check(child+".document.querySelector('#saveBound')");
       await view.CoreWebView2.ExecuteScriptAsync("(()=>{let d="+child+".document;d.querySelector('#dismiss').click();d.querySelector('#name').value='Updated';d.querySelector('#name').dispatchEvent(new Event('change'));d.querySelector('#sync').click()})()");
       await Check(child+".document.querySelector('#binding').textContent.includes('2 版')");
       await view.CoreWebView2.ExecuteScriptAsync(child+".document.querySelector('#dismiss').click()");
       await view.CoreWebView2.ExecuteScriptAsync(child+".document.querySelector('#back').click()");
       await view.CoreWebView2.ExecuteScriptAsync(child+".document.querySelector('#discard').click()");

       await Check("!document.getElementById('mtApp').open");
       await view.CoreWebView2.ExecuteScriptAsync("document.querySelector('#startAuto').click();document.querySelector('#switchRecipe').click()");
       await Check("document.querySelector('#recipe').value.includes('$muguang-sound')");
       string dir=Path.Combine(root,"test-project");
       OpenProject(Path.Combine(dir,"工程.json"));
       await Check("document.querySelector('#v') && document.querySelector('#v').videoWidth==640 && document.querySelectorAll('#versions button').length==2");
       await view.CoreWebView2.ExecuteScriptAsync("document.querySelector('#note').click();document.querySelector('#comment').value='Test';document.querySelector('#add').click()");
       await Check("document.querySelector('#count').textContent!='0'");
       await view.CoreWebView2.ExecuteScriptAsync("document.querySelector('#edit').click()");
       await Check("document.querySelector('#mlReview') && document.querySelector('#vid').videoWidth==640");
       Home();
       await Check("document.body.classList.contains('intro')");
       File.WriteAllText(Path.Combine(root,"smoke.txt"),"PASS WebView2 "+view.CoreWebView2.Environment.BrowserVersionString+" intro / draft v1-v2 / blank timeline / guide / project / 2 versions / H264 / note / multitrack / home");
       Close();
    }
#endif
 }
}


