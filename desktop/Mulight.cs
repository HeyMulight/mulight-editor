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
       await view.CoreWebView2.ExecuteScriptAsync("document.querySelector('#mtApp iframe').contentDocument.getElementById('back').click()");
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
       File.WriteAllText(Path.Combine(root,"smoke.txt"),"PASS WebView2 "+view.CoreWebView2.Environment.BrowserVersionString+" intro / blank timeline / guide / project / 2 versions / H264 / note / multitrack / home");
       Close();
    }
#endif
 }
}


