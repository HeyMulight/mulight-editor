using System;
using System.IO;
using System.Reflection;
using System.Text;
using System.Diagnostics;
using System.Security.Cryptography;
using System.IO.Compression;
using System.Windows.Forms;
using System.Drawing;
using System.Threading.Tasks;

class MulightSetup {
 static byte[] Restore(byte[] b, string kind) {
  if(kind=="raw")return b;
  int size=BitConverter.ToInt32(b,40),n=size/4,k=int.Parse(kind),end=44+2*k*n;
  if((k!=1&&k!=2)||size<0||size%4!=0||end>b.Length)throw new InvalidDataException();
  var output=new byte[44+size+b.Length-end];
  Buffer.BlockCopy(b,0,output,0,44);
  int left=0,diff=0;
  for(int i=0;i<n;i++) {
   left=(left+b[44+i]+(b[44+n+i]<<8))&65535;
   if(k==2)diff=(diff+b[44+2*n+i]+(b[44+3*n+i]<<8))&65535;
   int right=left+diff,p=44+4*i;
   output[p]=(byte)left;output[p+1]=(byte)(left>>8);
   output[p+2]=(byte)right;output[p+3]=(byte)(right>>8);
  }
  Buffer.BlockCopy(b,end,output,44+size,b.Length-end);
  return output;
 }
 static void Extract(string dest,Action<int> progress) {
  if(Directory.Exists(dest))throw new IOException("目标目录已存在，保留原文件。");
  Directory.CreateDirectory(dest);
  using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
  using(var z=new ZipArchive(input,ZipArchiveMode.Read))
  using(var hash=SHA256.Create())
  using(var reader=new StreamReader(z.GetEntry("files.tsv").Open(),Encoding.UTF8)) {
   int count=0,waves=0;
   string line;
   while((line=reader.ReadLine())!=null){
    string[] f=line.Split('\t');
    string path=Path.GetFullPath(Path.Combine(dest,f[2]));
    if(!path.StartsWith(dest+"\\",StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
    if(f[2].EndsWith(".wav"))waves++;
    using(var entry=z.GetEntry(f[2]).Open())
    using(var memory=new MemoryStream()){
     entry.CopyTo(memory);
     byte[] bytes=Restore(memory.ToArray(),f[0]);
     if(BitConverter.ToString(hash.ComputeHash(bytes)).Replace("-","").ToLowerInvariant()!=f[1])throw new InvalidDataException(f[2]);
     Directory.CreateDirectory(Path.GetDirectoryName(path));
     using(var file=File.Open(path,FileMode.CreateNew,FileAccess.Write))file.Write(bytes,0,bytes.Length);
    }
    if(++count%10==0)progress(count*94/z.Entries.Count);
   }
   if(waves!=600||count+1!=z.Entries.Count)throw new InvalidDataException();
  }
 }
 static string desktopName, installError;
 static bool preferenceSaved=false, makeDefault=false;
 static bool Skill(string dir) {
  var py=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),@".cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe");
  if(!File.Exists(py)){
   foreach(string folder in (Environment.GetEnvironmentVariable("PATH")??"").Split(';')){
    if(!Path.IsPathRooted(folder)||folder.ToLowerInvariant().Contains("windowsapps"))continue;
    var path=Path.Combine(folder,"python.exe");
    if(File.Exists(path)){py=path;break;}
   }
  }
  if(!File.Exists(py))return false;
  var opts=new ProcessStartInfo(py,"-I -B -X utf8 install.py --global --workspace ."+(makeDefault?" --default-editor":""));
  opts.WorkingDirectory=dir;opts.UseShellExecute=false;opts.CreateNoWindow=true;
  opts.RedirectStandardOutput=true;
  opts.StandardOutputEncoding=System.Text.Encoding.UTF8;
  using(var p=Process.Start(opts)){
   string line;
   while((line=p.StandardOutput.ReadLine())!=null){
    if(line.StartsWith("EDITOR_DEFAULT "))preferenceSaved=true;
    if(line.Contains("未替换") || line.Contains("个人技能目录"))installError=line;
    if(line.StartsWith("DESKTOP_SHORTCUT ")){
     string file=line.Substring("DESKTOP_SHORTCUT ".Length);
     if(File.Exists(file))desktopName=Path.GetFileNameWithoutExtension(file);
    }
   }
   p.WaitForExit();return p.ExitCode==0;
  }
 }
 [STAThread] static int Main(string[] args) {
  if(args.Length==2 && args[0]=="--test"){
   try{Extract(Path.GetFullPath(args[1]),i=>{});return 0;}catch(Exception){return 1;}
  }
  Application.EnableVisualStyles();
  string dest=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"HeyMulight","Editor-"+Guid.NewGuid().ToString("N").Substring(0,10));
  var window=new Form{Text="沐光剪辑台   /   Windows x64",ClientSize=new Size(530,218),StartPosition=FormStartPosition.CenterScreen,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,ControlBox=false,BackColor=Color.FromArgb(22,24,28),ForeColor=Color.White};
  var status=new Label{Text="沐光剪辑台  6.1 r11    /    当前用户离线安装",AutoSize=true,Left=24,Top=30,Font=new Font("Microsoft YaHei UI",11)};
  var bar=new ProgressBar{Left=24,Top=177,Width=480,Height=10,Visible=false};
  window.Controls.Add(status);window.Controls.Add(bar);
  var pref=new CheckBox{Text="将沐光设为 Codex 默认视频剪辑工具",Checked=false,AutoSize=true,Left=24,Top=78,ForeColor=Color.White,Font=new Font("Microsoft YaHei UI",10)};
  var note=new Label{Text="勾选后会备份并追加个人 AGENTS.md。未勾选时保留原有偏好。",AutoSize=true,Left=24,Top=112,ForeColor=Color.Silver,Font=new Font("Microsoft YaHei UI",9)};
  var go=new Button{Text="安装到当前用户",Left=345,Top=157,Width=155,Height=39,BackColor=Color.FromArgb(255,153,102),ForeColor=Color.Black,FlatStyle=FlatStyle.Flat};
  var cancel=new Button{Text="取消",Left=24,Top=157,Width=92,Height=39,FlatStyle=FlatStyle.Flat};
  window.Controls.AddRange(new Control[]{pref,note,go,cancel});
  cancel.Click+=delegate{window.Close();};
  window.AcceptButton=go;window.CancelButton=cancel;
  go.Click+=async delegate {
   makeDefault=pref.Checked;
   go.Visible=cancel.Visible=pref.Visible=note.Visible=false;
   bar.Visible=true;status.Text="正在展开剪辑台，校验 600 条音效…";
   try{
    await Task.Run(()=>Extract(dest,i=>window.BeginInvoke(new Action(()=>bar.Value=i))));
    status.Text="正在检查 Python 和安装 Skill…";
    bool ready=false;
    try{ready=await Task.Run(()=>Skill(dest));}catch(Exception){}
    bar.Value=100;
    status.Text=ready?"安装完成":"桌面版已就绪";
    if(ready)MessageBox.Show((desktopName==null?"桌面快捷方式未创建。":"双击桌面「"+desktopName+"」继续上次剪辑。")+"\n"+(makeDefault?(preferenceSaved?"已添加默认视频剪辑偏好。":"偏好未更改，请检查个人 AGENTS.md。"):"保留原有默认偏好。")+"\n新开 Codex 对话，发送「帮我剪个视频」，在内置页查看监看，完成后点「打开多轨剪辑台」。若找不到技能，请重启 Codex。","沐光剪辑台 · 安装完成");
    if(!ready)MessageBox.Show("独立桌面版已解压，个人技能未安装。请确认本机已安装 Codex 或 Python 3.11+，并允许个人目录写入。未改装到项目。\n"+installError+"\n"+dest,"沐光剪辑台");
    try{
     string menu=Environment.GetFolderPath(Environment.SpecialFolder.Programs);
     string shortcut=Path.Combine(menu,"沐光剪辑台 "+Path.GetFileName(dest).Substring(7)+".lnk");
     dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
     dynamic link=shell.CreateShortcut(shortcut);
     link.TargetPath=Path.Combine(dest,"Mulight.exe");link.WorkingDirectory=dest;link.Save();
    } catch(Exception){Process.Start(new ProcessStartInfo(dest){UseShellExecute=true});}
    Process.Start(new ProcessStartInfo(Path.Combine(dest,"Mulight.exe")){WorkingDirectory=dest,UseShellExecute=true});
    if(!ready)Process.Start(new ProcessStartInfo(dest){UseShellExecute=true});
   }catch(Exception ex){MessageBox.Show(ex.Message+"\n"+dest,"沐光安装未完成");}
   finally{window.Close();}
  };
  Application.Run(window);
  return 0;
 }
}
