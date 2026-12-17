// Famibox shell: a borderless WinForms window hosting WebView2.
// The page draws its own title bar and posts min / max / close / drag / size:<hit> messages.
using System;
using System.IO;
using System.Drawing;
using System.Reflection;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly: AssemblyTitle("Famibox")]
[assembly: AssemblyProduct("Famibox")]
[assembly: AssemblyVersion("3.0.0.0")]
public class Shell : Form {
 [DllImport("user32.dll")] static extern bool ReleaseCapture();
 [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h,int msg,IntPtr w,IntPtr l);
 const int WM_NCLBUTTONDOWN=0xA1, HTCAPTION=2;
 WebView2 view=new WebView2();
 string html;
 public Shell(string page){
  html=page;Text="Famibox";FormBorderStyle=FormBorderStyle.None;BackColor=Color.Black;
  StartPosition=FormStartPosition.CenterScreen;Size=new Size(1360,900);MinimumSize=new Size(960,620);
  try{Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch{}
  view.Dock=DockStyle.Fill;view.DefaultBackgroundColor=Color.Black;Controls.Add(view);
  Load+=async(s,e)=>{
   string data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Famibox","WebView2");
   var env=await CoreWebView2Environment.CreateAsync(null,data);
   await view.EnsureCoreWebView2Async(env);
   var core=view.CoreWebView2;
   core.Settings.AreDefaultContextMenusEnabled=false;core.Settings.IsStatusBarEnabled=false;core.Settings.IsZoomControlEnabled=false;
   core.WebMessageReceived+=OnMessage;
   core.DownloadStarting+=OnDownload;
   core.NewWindowRequested+=(o,a)=>{a.Handled=true;};
   core.Navigate(new Uri(html).AbsoluteUri);
  };
  Resize+=(s,e)=>{ if(view.CoreWebView2!=null) view.CoreWebView2.PostWebMessageAsString(WindowState==FormWindowState.Maximized?"maximized":"normal"); };
 }
 // Maximise to the working area so the taskbar stays visible.
 protected override void OnLoad(EventArgs e){MaximizedBounds=Screen.FromHandle(Handle).WorkingArea;base.OnLoad(e);}
 void OnMessage(object s,CoreWebView2WebMessageReceivedEventArgs e){
  string m=e.TryGetWebMessageAsString();
  if(m=="min")WindowState=FormWindowState.Minimized;
  else if(m=="max"){MaximizedBounds=Screen.FromHandle(Handle).WorkingArea;WindowState=WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;}
  else if(m=="close")Close();
  else if(m=="drag"){ReleaseCapture();SendMessage(Handle,WM_NCLBUTTONDOWN,(IntPtr)HTCAPTION,IntPtr.Zero);}
  else if(m.StartsWith("size:")&&WindowState==FormWindowState.Normal){int hit;if(int.TryParse(m.Substring(5),out hit)){ReleaseCapture();SendMessage(Handle,WM_NCLBUTTONDOWN,(IntPtr)hit,IntPtr.Zero);}}
 }
 // WAV / MIDI: ask where to save, like a normal Windows app.
 void OnDownload(object s,CoreWebView2DownloadStartingEventArgs e){
  var d=e.GetDeferral();
  BeginInvoke(new Action(()=>{
   using(var dlg=new SaveFileDialog()){
    dlg.FileName=Path.GetFileName(e.ResultFilePath);
    string ext=Path.GetExtension(e.ResultFilePath).ToLowerInvariant();
    dlg.Filter=ext==".mid"?"MIDI (*.mid)|*.mid":ext==".wav"?"WAV (*.wav)|*.wav":"All files|*.*";
    if(dlg.ShowDialog(this)==DialogResult.OK){e.ResultFilePath=dlg.FileName;e.Handled=true;}else e.Cancel=true;
   }
   d.Complete();
  }));
 }
 [STAThread] public static int Main(string[] args){
  try{
   string home=AppDomain.CurrentDomain.BaseDirectory, page=Path.Combine(home,"Famibox.html");
   if(!File.Exists(page))throw new FileNotFoundException("Famibox.html が Famibox.exe と同じフォルダにありません。");
   if(args.Length==1&&args[0]=="--check"){CoreWebView2Environment.GetAvailableBrowserVersionString();return 0;}
   Application.EnableVisualStyles();
   Application.Run(new Shell(page));return 0;
  }catch(WebView2RuntimeNotFoundException){
   MessageBox.Show("Microsoft Edge WebView2 Runtime が見つかりません。","Famibox",MessageBoxButtons.OK,MessageBoxIcon.Warning);return 2;
  }catch(Exception e){MessageBox.Show(e.Message,"Famibox",MessageBoxButtons.OK,MessageBoxIcon.Warning);return 1;}
 }
}
