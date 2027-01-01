using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows;
using System.Windows.Media;
using System.Windows.Threading;
using Forms=System.Windows.Forms;
using Gdi=System.Drawing;

namespace Tide
{
    internal sealed class Theme : IDisposable
    {
        const string Id=@"Local\UIStudio.Tide.1.";
        readonly Surface water=new Surface("Tide Marine Light");
        readonly Surface actor=new Surface("Tide Orca");
        readonly Swim swim=new Swim(new Random());
        readonly DispatcherTimer pulse=new DispatcherTimer(DispatcherPriority.Background);
        readonly Stopwatch clock=Stopwatch.StartNew();
        readonly EventWaitHandle stop=new EventWaitHandle(false,EventResetMode.AutoReset,Id+"quit");
        readonly EventWaitHandle change=new EventWaitHandle(false,EventResetMode.AutoReset,Id+"change");
        readonly EventWaitHandle pause=new EventWaitHandle(false,EventResetMode.AutoReset,Id+"pause");
        readonly Forms.NotifyIcon tray=new Forms.NotifyIcon();
        readonly Forms.ContextMenuStrip menu=new Forms.ContextMenuStrip();
        readonly Forms.ToolStripMenuItem paused=new Forms.ToolStripMenuItem("暂停主题");
        readonly Forms.ToolStripMenuItem soft=new Forms.ToolStripMenuItem("淡化装饰");
        readonly Forms.ToolStripMenuItem badge=new Forms.ToolStripMenuItem("显示鲸鱼标志");
        readonly Gdi.Icon icon;
        readonly string report;
        bool attached,dirty=true,hoverBadge,ever,everGirl,everReturn;
        bool layered,passThrough;
        double nextCheck;
        double elapsed,fade=1;
        IntPtr target;
        Bounds last;
        string previous;

        internal static Gdi.Icon TrayArt()
        {
            var visual=new DrawingVisual();
            using(var c=visual.RenderOpen()) {
                c.DrawEllipse(new SolidColorBrush(Color.FromRgb(12,72,106)),null,new Point(16,16),16,16);
                c.PushTransform(new TranslateTransform(3,6));
                Art.Logo(c);
                c.Pop();
            }
            var image=Proof.Raster(visual,32,32);
            var bytes=new byte[32*32*4];
            image.CopyPixels(bytes,128,0);
            using(var bmp=new Gdi.Bitmap(32,32,Gdi.Imaging.PixelFormat.Format32bppPArgb)) {
                var data=bmp.LockBits(new Gdi.Rectangle(0,0,32,32),Gdi.Imaging.ImageLockMode.WriteOnly,bmp.PixelFormat);
                System.Runtime.InteropServices.Marshal.Copy(bytes,0,data.Scan0,bytes.Length);
                bmp.UnlockBits(data);
                IntPtr handle=bmp.GetHicon();
                try { using(var temp=Gdi.Icon.FromHandle(handle))return (Gdi.Icon)temp.Clone(); }
                finally {Desktop.DestroyIcon(handle);}
            }
        }

        public Theme(string file)
        {
            report=file;
            icon=TrayArt();
            tray.Icon=icon;
            tray.Text="深海漫游 · 双击变身，右键管理";
            var title=menu.Items.Add("深海漫游   /   虎鲸娘");
            title.Enabled=false;
            menu.Items.Add(new Forms.ToolStripSeparator());
            menu.Items.Add("立即变身",null,delegate{Trigger();});
            foreach(var item in new[]{soft,badge,paused}){
                item.CheckOnClick=true;menu.Items.Add(item);
                item.CheckedChanged+=delegate{dirty=true;};
            }
            badge.Checked=true;
            menu.Items.Add(new Forms.ToolStripSeparator());
            menu.Items.Add("退出主题",null,delegate{Dispatcher.CurrentDispatcher.BeginInvokeShutdown(DispatcherPriority.Normal);});
            tray.ContextMenuStrip=menu;
            tray.DoubleClick+=delegate{Trigger();};
            tray.Visible=true;
            pulse.Tick+=delegate{Update();};
            pulse.Interval=TimeSpan.FromMilliseconds(100);
            pulse.Start();
        }

        void Trigger()
        {
            paused.Checked=false;
            swim.Change(SystemParameters.ClientAreaAnimation);
            dirty=true;
        }
        void Record(string state)
        {
            if(report==null)return;
            string value=state+" passive="+(actor.Passive && water.Passive)+
                " visibleAbove="+layered+" clickThrough="+passThrough+" seen="+ever+" transformed="+everGirl+" returned="+everReturn;
            if(previous==value)return;
            try {File.WriteAllText(report,value);previous=value;}catch(IOException){}
        }
        void Sleep(string status)
        {
            actor.Hide();water.Hide();
            target=IntPtr.Zero;
            attached=false;
            pulse.Interval=TimeSpan.FromMilliseconds(220);
            Record(status);
        }
        void Update()
        {
            if(stop.WaitOne(0)){Dispatcher.CurrentDispatcher.BeginInvokeShutdown(DispatcherPriority.Normal);return;}
            if(change.WaitOne(0)) Trigger();
            if(pause.WaitOne(0))paused.Checked=!paused.Checked;
            IntPtr h=Desktop.GetForegroundWindow();
            Bounds b;
            if(paused.Checked || SystemParameters.HighContrast){
                Sleep("paused");return;
            }
            if(!Desktop.Target(h)||!Desktop.Measure(h,out b)){
                Sleep("waiting");return;
            }
            bool motion=SystemParameters.ClientAreaAnimation;
            pulse.Interval=TimeSpan.FromMilliseconds(motion?40:125);
            bool reset=target!=h || !attached;
            bool geometry=reset||b.Width!=last.Width||b.Height!=last.Height||b.Scale!=last.Scale;
            bool move=geometry||last.X!=b.X||last.Y!=b.Y;
            bool refresh=dirty||geometry;
            double now=clock.Elapsed.TotalSeconds;
            swim.Layout(b.W,b.H,reset||!motion?0:Math.Min(.1,now-elapsed));
            elapsed=now;
            Desktop.Point mouse;
            bool hasPoint=Desktop.GetCursorPos(out mouse);
            double mx=(mouse.X-b.X)/b.Scale,my=(mouse.Y-b.Y)/b.Scale;
            bool dim=hasPoint&&Math.Abs(mx-swim.X)<swim.Size*116&&Math.Abs(my-swim.Y)<swim.Size*86;
            bool near=hasPoint&&mx>b.W-180&&my>b.H-82;
            double oldFade=fade;
            fade=dim?0:Math.Min(1,fade+.14);
            if (Desktop.GetForegroundWindow()!=h) {Sleep("waiting");return;}
            // Reassert stacking only if our own layers fell behind the main window.
            bool check=reset||now>=nextCheck;
            bool raise=reset||(check&&!IsAbove(h));
            if((move||raise) && !water.Place(b.X,b.Y,b.Width,b.Height,raise)){Sleep("position");return;}
            if(refresh||hoverBadge!=near){
                using(var context=water.Begin(b.Scale)){
                    Paint.Water(context,b.W,b.H,soft.Checked);
                    if(badge.Checked&&!near)Paint.Brand(context,b.W,b.H);
                    context.Pop();
                }
                hoverBadge=near;
            }
            double scale=swim.Size*b.Scale;
            int radius=(int)Math.Ceiling(Paint.Half*scale);
            if((motion||move||raise)&&!actor.Place(b.X+(int)(swim.X*b.Scale)-radius,b.Y+(int)(swim.Y*b.Scale)-radius,
                    2*radius,2*radius,raise)){Sleep("position");return;}
            if(refresh||motion||oldFade!=fade){
                using(var context=actor.Begin(b.Scale)){
                    context.PushTransform(new TranslateTransform(radius/b.Scale,radius/b.Scale));
                    Paint.Character(context,swim,swim.Opacity*fade*(soft.Checked ? .55 : 1));
                    context.Pop();context.Pop();
                }
            }
            attached=true;dirty=false;target=h;last=b;
            if(check) {
                nextCheck=now+1;
                layered=IsAbove(h);
                if(report!=null){
                    var pt=new Desktop.Point { X=b.X+(int)(swim.X*b.Scale), Y=b.Y+(int)(swim.Y*b.Scale) };
                    IntPtr hit=Desktop.WindowFromPoint(pt);
                    passThrough=hit!=IntPtr.Zero && hit!=actor.Handle && hit!=water.Handle &&
                        Desktop.GetAncestor(hit,2)==h;
                }
            }
            if(report==null)return;
            bool shown=layered&&Desktop.IsWindowVisible(actor.Handle)&&Desktop.IsWindowVisible(water.Handle);
            if(shown)ever=true;
            if(shown&&swim.Morph==1)everGirl=true;
            if(everGirl&&shown&&swim.Morph==0)everReturn=true;
            Record(!shown?"not-visible":swim.Morph==1?"girl":swim.Morph>0?"transition":"orca");
        }

        bool IsAbove(IntPtr h)
        {
            bool haveWater=false,haveActor=false;
            // GW_HWNDPREV walks up the Z order, without grabbing focus.
            for(int i=0;i<24;i++){
                h=Desktop.GetWindow(h,3);
                if(h==IntPtr.Zero)break;
                if(h==water.Handle)haveWater=true;
                if(h==actor.Handle)haveActor=true;
                if(haveWater&&haveActor)return true;
            }
            return false;
        }

        public void Dispose()
        {
            pulse.Stop();
            tray.Visible=false;tray.Dispose();menu.Dispose();icon.Dispose();
            actor.Dispose();water.Dispose();stop.Dispose();change.Dispose();pause.Dispose();
        }

        [STAThread]
        public static int Main(string[] args)
        {
            Desktop.SetProcessDpiAwarenessContext(new IntPtr(-4));
            var store=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"UIStudio","Tide");
            try {
                if(args.Length==2 && args[0]=="--test")return Proof.Run(args[1]);
                if(args.Length==1 && (args[0]=="--quit"||args[0]=="--change"||args[0]=="--pause")){
                    try{using(var signal=EventWaitHandle.OpenExisting(Id+args[0].Substring(2)))signal.Set();}
                    catch(WaitHandleCannotBeOpenedException){return 2;}
                    return 0;
                }
                bool first;
                using(var mutex=new Mutex(true,Id+"run",out first)){
                    if(!first){
                        try{using(var signal=EventWaitHandle.OpenExisting(Id+"change"))signal.Set();}
                        catch(WaitHandleCannotBeOpenedException){}
                        return 0;
                    }
                    Directory.CreateDirectory(store);
                    using(var theme=new Theme(args.Length==1&&args[0]=="--verify"?Path.Combine(store,"state.txt"):null))
                        Dispatcher.Run();
                }
                return 0;
            }
            catch(Exception e){
                Directory.CreateDirectory(store);
                File.WriteAllText(Path.Combine(store,"error.txt"),e.ToString());
                return 1;
            }
        }
    }
}
