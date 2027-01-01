using System;
using System.Globalization;
using System.Windows;
using System.Windows.Media;

namespace Tide
{
    internal sealed class Swim
    {
        readonly Random random;
        public double Time {get;private set;}
        public double Morph {get;private set;}
        public double Next {get;private set;}
        public double End {get;private set;}
        public double X,Y,Size,Facing,Opacity;
        public Swim(Random rng)
        {
            random=rng;
            Rest();
        }
        void Rest(){ Next=Time+30+90*random.NextDouble(); End=0; }
        public void Change(bool animate=true)
        {
            if (End>0) {
                if (!animate) { Rest(); Morph=0; }
                return;
            }
            Next=Time;
            End=Time+6+3*random.NextDouble();
            // With system animation disabled, a manual switch is instantaneous.
            if(!animate) { Time+=2; Morph=1; }
        }

        public void Layout(double w,double h,double dt)
        {
            Time+=dt;
            if (End==0 && Time>=Next) Change();
            if (End>0 && Time>=End) Rest();
            double p=Math.Max(0,Math.Min(1,Math.Min(Time-Next,End-Time)/1.2));
            Morph=p*p*(3-2*p);
            // The narrow right-hand band keeps the main reading column clear.
            double wide=Math.Min(1,Math.Max(0,(w-640)/760));
            Size=.46+.30*wide;
            double margin=Size*104+10;
            double range=Math.Min(w*.18, Math.Max(24,(w-900)*.34));
            double phase=Time*.22-1.15;
            X=w-margin-range*(1-Math.Cos(phase))/2;
            Y=h*(.37+.154*Math.Sin(Time*.12-.8)) + Math.Sin(Time*1.4)*3;
            Y=Math.Max(65+Size*93,Math.Min(h-78-Size*93,Y));
            double turn=Math.Sin(phase);
            Facing=(turn>0?-1:1)*(.30+.70*Math.Tanh(6*Math.Abs(turn)));
            Opacity=.41+.32*wide;
        }
    }

    internal static class Paint
    {
        public const int Half=110;
        public static void Water(DrawingContext c, double w,double h,bool soft)
        {
            if (soft)c.PushOpacity(.5);
            Art.Backdrop(c,w,h);
            if(soft)c.Pop();
        }

        public static void Brand(DrawingContext c,double w,double h)
        {
            // Decorative signature, never painted over the app title or buttons.
            if (w<840 || h<460) return;
            c.PushTransform(new TranslateTransform(w-156,h-56));
            c.PushOpacity(.41);
            Art.Logo(c);
            var text=new FormattedText("DeepSeek Harness",CultureInfo.InvariantCulture,
                FlowDirection.LeftToRight,new Typeface("Segoe UI Semibold"),11,Brushes.White,1);
            c.DrawText(text,new Point(33,2));
            c.Pop();c.Pop();
        }

        public static void Character(DrawingContext c,Swim s,double opacity)
        {
            c.PushOpacity(opacity);
            c.PushTransform(new ScaleTransform(s.Size,s.Size));
            Art.Creature(c,s.Time,s.Morph,s.Facing);
            c.Pop();c.Pop();
        }
    }
}
