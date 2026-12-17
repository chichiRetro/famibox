// Pixel icon: a gold crescent on a Famicom-red tile, drawn on a 16×16 grid and scaled ×16.
using System;using System.IO;using System.Drawing;using System.Drawing.Imaging;
class IconFile{static void Main(string[] a){
 string[] g={"................","................","......####......","....####........","...###..........","..###...........","..###...........",".###............",".###............",".###..........#.","..###........##.","..####......###.","...#####..####..","....#########...","......#####.....","................"};
 using(var img=new Bitmap(256,256))using(var gr=Graphics.FromImage(img)){
  gr.Clear(Color.Transparent);
  using(var red=new SolidBrush(Color.FromArgb(184,32,46)))gr.FillRectangle(red,16,16,224,224);
  using(var dark=new SolidBrush(Color.FromArgb(126,20,32))){gr.FillRectangle(dark,16,224,224,16);gr.FillRectangle(dark,224,16,16,224);}
  using(var gold=new SolidBrush(Color.FromArgb(242,196,109)))
   for(int y=0;y<16;y++)for(int x=0;x<16;x++)if(g[y][x]=='#')gr.FillRectangle(gold,x*16,y*16,16,16);
  using(var b=new MemoryStream())using(var o=new BinaryWriter(File.Create(a[0]))){
   img.Save(b,ImageFormat.Png);o.Write((short)0);o.Write((short)1);o.Write((short)1);o.Write(0);o.Write((short)1);o.Write((short)32);o.Write((int)b.Length);o.Write(22);o.Write(b.ToArray());}
 }}}
