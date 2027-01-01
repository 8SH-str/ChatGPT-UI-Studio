using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;

namespace Tide
{
    // Read only foreground window geometry. Window styles and positions are
    // applied exclusively to the two decorative surfaces owned by this process.
    internal static class Desktop
    {
        [StructLayout(LayoutKind.Sequential)]
        internal struct Point { public int X, Y; }
        [StructLayout(LayoutKind.Sequential)]
        internal struct Rect { public int Left, Top, Right, Bottom; }

        [DllImport("user32.dll")] internal static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr handle, out int pid);
        [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
        [DllImport("user32.dll")] internal static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref Point pt);
        [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out Rect rect);
        [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
        [DllImport("user32.dll")] internal static extern bool GetCursorPos(out Point pt);
        [DllImport("user32.dll")] internal static extern bool SetWindowPos(IntPtr h, IntPtr after,
            int x, int y, int cx, int cy, uint flags);
        [DllImport("user32.dll", EntryPoint="GetWindowLongW")] internal static extern int Style(IntPtr h, int index);
        [DllImport("user32.dll")] internal static extern IntPtr WindowFromPoint(Point pt);
        [DllImport("user32.dll")] internal static extern IntPtr GetAncestor(IntPtr h, uint flags);
        [DllImport("user32.dll")] internal static extern IntPtr GetWindow(IntPtr h, uint relation);
        [DllImport("user32.dll")] internal static extern bool SetProcessDpiAwarenessContext(IntPtr mode);
        [DllImport("user32.dll")] internal static extern bool DestroyIcon(IntPtr icon);
        [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int v, int n);

        static IntPtr cached;
        static int cachedPid;
        static bool valid;
        static long refresh;
        static readonly Stopwatch watch = Stopwatch.StartNew();

        internal static bool Eligible(string name)
        {
            return String.Equals(name,"ChatGPT",StringComparison.OrdinalIgnoreCase) ||
                   String.Equals(name,"Codex",StringComparison.OrdinalIgnoreCase);
        }

        internal static bool Target(IntPtr h)
        {
            int pid;
            if (h == IntPtr.Zero || GetWindowThreadProcessId(h,out pid) == 0) return false;
            if (cached == h && pid == cachedPid && watch.ElapsedMilliseconds < refresh) return valid;
            cached = h;
            cachedPid = pid;
            refresh = watch.ElapsedMilliseconds + 1800;
            valid = false;
            try {
                using (Process p=Process.GetProcessById(pid))
                    valid = Eligible(p.ProcessName) && p.MainWindowHandle == h;
            }
            catch (ArgumentException) {}
            catch (InvalidOperationException) {}
            catch (System.ComponentModel.Win32Exception) {}
            return valid;
        }

        internal static bool Measure(IntPtr h, out Bounds view)
        {
            view = new Bounds();
            Rect rc;
            Point origin = new Point();
            int cloaked;
            if (!IsWindowVisible(h) || IsIconic(h) ||
                (DwmGetWindowAttribute(h,14,out cloaked,4)==0 && cloaked!=0) ||
                !GetClientRect(h,out rc) || !ClientToScreen(h,ref origin)) return false;
            view.X=origin.X; view.Y=origin.Y;
            view.Width=rc.Right-rc.Left; view.Height=rc.Bottom-rc.Top;
            view.Scale=Math.Max(1.0,GetDpiForWindow(h)/96.0);
            return view.Width>=400*view.Scale && view.Height>=320*view.Scale;
        }
    }

    internal struct Bounds
    {
        public int X,Y,Width,Height;
        public double Scale;
        public double W {get{return Width/Scale;}}
        public double H {get{return Height/Scale;}}
    }

    internal sealed class Surface : IDisposable
    {
        const int Transparent=0x20, Tool=0x80, Layered=0x80000, NoActivate=0x8000000;
        const int Required=Transparent|Tool|Layered|NoActivate;
        const uint KeepFocus=0x10|0x200, Show=0x40, HideWindow=0x80;
        readonly HwndSource source;
        readonly DrawingVisual visual = new DrawingVisual();
        internal IntPtr Handle {get{return source.Handle;}}
        internal bool Shown {get;private set;}
        internal bool Passive {get{return (Desktop.Style(Handle,-20)&Required)==Required;}}

        public Surface(string name)
        {
            var options = new HwndSourceParameters(name,1,1) {
                WindowStyle=unchecked((int)0x80000000), ExtendedWindowStyle=Required,
                UsesPerPixelOpacity=true, AdjustSizingForNonClientArea=false
            };
            source=new HwndSource(options);
            source.CompositionTarget.BackgroundColor=Colors.Transparent;
            source.RootVisual=visual;
            if (!Passive) throw new InvalidOperationException("Transparent layer unavailable");
        }

        internal DrawingContext Begin(double scale)
        {
            // Window coordinates are physical pixels, art is measured in DIPs.
            double factor=scale/source.CompositionTarget.TransformToDevice.M11;
            var context=visual.RenderOpen();
            context.PushTransform(new ScaleTransform(factor,factor));
            return context;
        }

        internal bool Place(int x,int y,int w,int h,bool raise)
        {
            if (!Passive) { Hide(); return false; }
            Shown = Desktop.SetWindowPos(Handle,IntPtr.Zero,x,y,w,h,
                KeepFocus|Show|((raise||!Shown)?0u:4u));
            return Shown;
        }

        internal void Hide()
        {
            if (Shown) Desktop.SetWindowPos(Handle,IntPtr.Zero,0,0,0,0,KeepFocus|HideWindow|7);
            Shown=false;
        }

        public void Dispose(){ Hide(); source.Dispose(); }
    }
}
