using System;
using System.IO;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace Tide
{
    internal static class Proof
    {
        public static RenderTargetBitmap Raster(Visual visual,int w,int h)
        {
            var image=new RenderTargetBitmap(w,h,96,96,PixelFormats.Pbgra32);
            image.Render(visual);
            return image;
        }
        static void Check(bool pass,string name)
        {
            if(!pass)throw new InvalidOperationException(name);
        }
        static void Save(string file,RenderTargetBitmap image)
        {
            var encoder=new PngBitmapEncoder();
            encoder.Frames.Add(BitmapFrame.Create(image));
            using(var output=File.Create(file))encoder.Save(output);
        }

        public static int Run(string folder)
        {
            Directory.CreateDirectory(folder);
            Check(Desktop.Eligible("ChatGPT")&&Desktop.Eligible("codex")&&!Desktop.Eligible("chrome"),"process scope");
            var swim=new Swim(new Random(11));
            foreach(int w in new[]{400,768,920,1280,1600,2550}){
                int h=(int)Math.Max(320,w*.6);
                for(int i=0;i<3000;i++){
                    swim.Layout(w,h,.04);
                    double r=swim.Size*Paint.Half;
                    Check(swim.X-r>=0&&swim.X+r<=w&&swim.Y-r>=0&&swim.Y+r<=h,"geometry");
                    Check(swim.Morph>=0&&swim.Morph<=1,"transition");
                }
            }
            var manual=new Swim(new Random(1));
            manual.Change(false);
            manual.Layout(900,600,0);
            Check(manual.Morph==1,"static girl");
            manual.Change(false);
            manual.Layout(900,600,0);
            Check(manual.Morph==0,"static orca");
            for(int i=0;i<50;i++){
                var s=new Swim(new Random(i));
                Check(s.Next>=30&&s.Next<=120,"initial interval");
                s.Layout(1240,740,s.Next+.1);
                Check(s.End-s.Next>=6&&s.End-s.Next<=9,"duration");
                s.Layout(1240,740,2);
                Check(s.Morph==1,"girl");
                s.Layout(1240,740,8);
                Check(s.Morph==0 && s.Next-s.Time>=30 && s.Next-s.Time<=120,"return");
            }
            using(var icon=Theme.TrayArt())
            using(var output=File.Create(Path.Combine(folder,"Tide.ico")))icon.Save(output);
            var art=new DrawingVisual();
            using(var c=art.RenderOpen()){
                Paint.Water(c,1280,760,false);
            }
            var pixels=new byte[1280*760*4];
            Raster(art,1280,760).CopyPixels(pixels,5120,0);
            int peak=0,center=0;
            for(int y=0;y<760;y++)for(int x=0;x<1280;x++){
                int alpha=pixels[4*(y*1280+x)+3];
                peak=Math.Max(peak,alpha);
                if(x>=360&&x<=920&&y>210&&y<560)center=Math.Max(center,alpha);
            }
            Check(peak>0&&center<=22,"readability");
            using(var c=art.RenderOpen()){
                // Dark test background only, no screenshot of the actual client.
                c.DrawRectangle(new SolidColorBrush(Color.FromRgb(23,35,48)),null,new Rect(0,0,1280,760));
                Paint.Water(c,1280,760,false);
                Paint.Brand(c,1280,760);
                var s=new Swim(new Random(5));
                for(int i=0;i<3;i++){
                    if(i==1)s.Change();
                    s.Layout(1280,760,i==0?1.5:i==1?.6:1.4);
                    s.Size=1.75;s.Facing=1;
                    c.PushTransform(new TranslateTransform(240+400*i,340));
                    Paint.Character(c,s,1);c.Pop();
                }
            }
            Save(Path.Combine(folder,"art.png"),Raster(art,1280,760));
            // This surface is never activated; check the actual Win32 flags.
            using(var layer=new Surface("Tide verification")){
                Check(layer.Passive,"non-interactive");
                Check(layer.Place(-16000,-16000,64,64,true),"position");
                Check(layer.Passive&&Desktop.IsWindowVisible(layer.Handle),"shown");
                layer.Hide();
                Check(!Desktop.IsWindowVisible(layer.Handle),"hidden");
            }
            File.WriteAllText(Path.Combine(folder,"checks.txt"),"PASS: scope, 18000 frames, 50 transformations, transparency, click-through styles and hide. Alpha peak="+peak+" center="+center);
            return 0;
        }
    }
}
