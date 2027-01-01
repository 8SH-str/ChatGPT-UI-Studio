// Native, local vector artwork. All dimensions are device-independent pixels.
using System;
using System.Windows;
using System.Windows.Media;

namespace Tide
{
    internal static class Art
    {
        static Color ColorOf(string hex) { return (Color)ColorConverter.ConvertFromString("#" + hex); }
        static T Lock<T>(T value) where T : Freezable { value.Freeze(); return value; }
        static Brush Solid(string hex) { return Lock(new SolidColorBrush(ColorOf(hex))); }
        static Pen Line(string color, double width)
        {
            return Lock(new Pen(Solid(color), width) {
                StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round, LineJoin = PenLineJoin.Round
            });
        }
        static Brush Fade(string top, string bottom)
        {
            return Lock(new LinearGradientBrush(ColorOf(top), ColorOf(bottom), 90));
        }
        static Brush Glow(string rgb)
        {
            var b = new RadialGradientBrush(ColorOf(rgb), ColorOf("00" + rgb.Substring(rgb.Length - 6)));
            b.GradientStops.Insert(1, new GradientStop(ColorOf("16" + rgb.Substring(rgb.Length - 6)), .58));
            return Lock(b);
        }
        static DrawingGroup Layer(Action<DrawingContext> paint)
        {
            var group = new DrawingGroup();
            using (var c = group.Open()) paint(c);
            return Lock(group);
        }
        static void Path(DrawingContext c, string d, Brush fill, Pen stroke = null)
        {
            c.DrawGeometry(fill, stroke, Geometry.Parse(d));
        }
        static void Oval(DrawingContext c, Brush fill, double x, double y, double rx, double ry)
        {
            c.DrawEllipse(fill, null, new Point(x, y), rx, ry);
        }

        static readonly Brush Night = Solid("081220"), Milk = Solid("F4FCFF"), Ice = Solid("8FEAFF"),
            Petal = Solid("FFC0BC"), Skin = Solid("FFE3D2"), Pearl = Solid("CAF1FC");
        static readonly Pen Outline = Line("A1DDF6", 1.05), Gleam = Line("B1E7FF", .9), Ink = Line("122239", 1.2);
        static readonly Brush Hair = Fade("253556", "080F22");
        static readonly Drawing Mark = Layer(delegate(DrawingContext c) {
            c.PushTransform(new MatrixTransform(.5, 0, 0, .5, -1.5, -1.5));
            Path(c, "M6 14C9 8 16 5 23 6Q26 6 30 4Q32 4 29 8C29 12 38 21 42 24L43 21Q36 16 39 4Q42 12 47 11Q51 10 55 7Q55 16 47 18Q46 29 40 34Q40 36 45 38Q42 40 35 38C20 49 0 37 6 14ZM8 18C6 29 13 38 23 37Q20 35 21 31Q27 37 35 38C28 29 21 17 8 18ZM30 20Q35 21 38 26Q35 27 33 24L33 22L32 23Z", Brushes.White);
            c.Pop();
        });
        public static void Logo(DrawingContext c) { c.DrawDrawing(Mark); }

        // Draw only at the edges. The title bar and central reading area remain clear.
        public static void Backdrop(DrawingContext c, double width, double height)
        {
            if (width < 150 || height < 150) return;
            double top = Math.Min(275, height * .32), bed = Math.Min(140, height * .16);
            c.PushClip(new RectangleGeometry(new Rect(0, 0, width, height)));
            Oval(c, Glow("331888BA"), .78 * width, 0, .48 * width, top);
            Oval(c, Glow("280F8AAE"), width, .4 * height, .08 * width, .62 * height);
            Oval(c, Glow("22135B88"), 0, .76 * height, .12 * width, .48 * height);
            var rng = new Random(163);
            for (int i = 0; i < 18; i++)
            {
                double x = width * (.52 + .5 * rng.NextDouble());
                double len = top * (.4 + .6 * rng.NextDouble()), tilt = len * .48;
                double w = width * (.003 + .012 * rng.NextDouble());
                var g = new StreamGeometry();
                using (var p = g.Open())
                {
                    p.BeginFigure(new Point(x, 0), true, true);
                    p.LineTo(new Point(x+w, 0), false, false);
                    p.LineTo(new Point(x-tilt+w*3, len), false, false);
                    p.LineTo(new Point(x-tilt-w, len), false, false);
                }
                c.DrawGeometry(Fade(i%3 == 0 ? "0D8DE9FF" : "068DE9FF", "008DE9FF"), null, g);
            }
            // Silhouettes fall away from the bottom right badge.
            c.PushTransform(new MatrixTransform(width / 1000, 0, 0, bed / 100, 0, height - bed));
            Path(c, "M0 3L29 19 56 24 77 43 110 52 127 65 151 68 164 73 190 75 232 89 253 88 301 96 425 100H0Z", Fade("141975AE", "22104372"));
            Path(c, "M0 41L17 46 28 59 55 63 84 78 110 85 132 89 205 100H0Z", Fade("18086284", "24022039"));
            c.Pop();
            Brush speck = Solid("358BDFFF"), faint = Solid("1D7ABDFF");
            for (int i = 0; i < 95; i++)
            {
                double x = rng.NextDouble() * width, y = rng.NextDouble() * height;
                if (x > width-55 && y > height-36) continue;
                if (y > .76 * top && x > width * .12 && x < width * .91) continue;
                double r = .32 + rng.NextDouble() * .96;
                Oval(c, i%4 == 0 ? speck : faint, x, y, r, r);
            }
            c.Pop();
        }

        // Precompute a cycle of smooth axial deformation. The flukes lag the tail stock.
        const int Steps = 64;
        static readonly Brush Coat = Fade("213D5C", "020B16");
        static readonly Drawing[] Bodies = BuildBodies();
        static Drawing[] BuildBodies()
        {
            var poses = new Drawing[Steps];
            for (int i=0; i<Steps; i++)
            {
                double phase = 2 * Math.PI * i / Steps;
                int tip = (int)Math.Round(Math.Sin(phase)*16);
                int mid = (int)Math.Round(Math.Sin(phase+.86)*7);
                poses[i] = Layer(delegate(DrawingContext c) {
                    c.PushTransform(new TranslateTransform(-64,tip));
                    c.PushTransform(new RotateTransform(-16*Math.Sin(phase-.62)));
                    Path(c, "M3 0 Q-6 -14 -24 -14 Q-20 -4 -10 0 Q-19 2 -22 12 Q-5 11 3 0Z", Night, Gleam);
                    Path(c, "M-17 8Q-11 3 -6 3L-11 7Z", Pearl);
                    c.Pop(); c.Pop();
                    Path(c,"M27 5Q31 16 49 22Q52 16 41 6Z",Solid("132942"),Gleam);
                    Path(c,String.Format("M-67 {0} Q-45 {1} -18 -14 C-14 -17 -20 -32 -25 -41 Q-15 -41 0 -18 C29 -24 60 -18 69 -5 Q81 9 61 14 C27 24 3 18 -20 11 Q-43 {2} -67 {3}Z",tip-2,mid-6,mid+7,tip+2), Coat, Outline);
                    Path(c,String.Format("M-53 {0} Q-26 -3 -19 1 C-5 9 6 14 28 13 Q65 10 73 4 Q69 15 39 17 Q10 21 -13 11 Q-31 0 -53 {0}Z",mid+1), Milk);
                    Path(c,"M-23 -9Q-12 -21 5 -13Q-8 -14 -11 -4Z",Solid("6387A8"));
                });
            }
            return poses;
        }
        static readonly Drawing Face = Layer(delegate(DrawingContext c) {
            Path(c,"M8 -17Q36 -21 54 -13Q28 -17 8 -14Z", Solid("537CA1"));
            Path(c,"M24 -6C25 -13 45 -8 46 -2C47 3 25 0 24 -6Z",Milk);
            Oval(c,Night,52,2,2.3,2);Oval(c,Milk,53,1.3,.92,.86);
            Path(c,"M57 7Q68 8 73 4",null,Ink);
        });
        static readonly Drawing Flipper = Layer(delegate(DrawingContext c) {
            Path(c,"M8 0 C10 10 -8 28 -20 24 Q-25 17 -9 0",Night,Line("628DB4",.8));
            Path(c,"M-16 21Q-5 17 1 11Q-5 20 -16 21",Solid("254463"));
        });
        static void Orca(DrawingContext c, double t, double facing)
        {
            c.PushTransform(new ScaleTransform(.965*facing,.965));
            c.PushTransform(new RotateTransform(3*Math.Sin(t*1.3)));
            c.DrawDrawing(Bodies[(int)(t*2.55*Steps/(Math.PI*2)) & (Steps-1)]);
            c.DrawDrawing(Face);
            c.PushTransform(new RotateTransform(9*Math.Sin(t*2.55-.4),20,6));
            c.PushTransform(new TranslateTransform(20,6));c.DrawDrawing(Flipper);
            c.Pop();c.Pop();c.Pop();c.Pop();
        }

        static readonly Drawing Fin = Layer(delegate(DrawingContext c) {
            Path(c, "M9 28Q37 22 37 -5Q24 -12 27 -23L39 -16Q46 -23 52 -26Q55 -14 43 -6Q43 28 13 35Z", Hair, Outline);
            Path(c, "M13 30Q35 21 40 6Q36 27 14 33Z", Milk);
        });
        static readonly Drawing HairLock = Layer(delegate(DrawingContext c) {
            Path(c,"M18 -21 Q34 -7 28 4C23 15 38 21 39 10Q41 25 25 23Q25 27 30 28Q14 27 14 8Z",Hair,Outline);
            Path(c,"M23 -9Q30 -6 24 5Q21 14 27 17Q18 17 23 2Z",Solid("40628F"));
        });
        static readonly Drawing Dress = Layer(delegate(DrawingContext c) {
            for(int side=-1;side<=1;side+=2) {
                c.PushTransform(new ScaleTransform(side,1));
                Path(c,"M4 18L13 20L12 37Q8 41 4 37Z",Milk,Gleam);
                Oval(c,Night,9,37,6,4);
                Oval(c,Pearl,11,36,1.6,.75);
                c.Pop();
            }
            Path(c, "M-12 5 L-22 27 Q-18 31 -14 29 Q-10 34 -5 31 Q0 35 5 31 Q10 34 14 29 Q18 31 22 27 L12 5Z", Milk, Outline);
            Path(c,"M-12 4L-22 24Q0 34 22 24L12 4Z",Hair,Ink);
            Path(c,"M-8 6L-12 24Q0 29 12 24L8 6Z",Milk);
            Oval(c,Hair,0,-11,28,25);
            Oval(c,Skin,0,-8,25,21);
            Path(c,"M-25 0Q-35 -8 -39 -19L-28 -16Q-26 -34 -7 -35Q-4 -46 6 -43Q1 -42 0 -36Q23 -36 28 -16L39 -19Q36 -7 25 0L20 -15L14 -10L4 -21Q3 -13 -8 -9L-6 -19Q-13 -10 -21 -10Z",Hair,Outline);
            Path(c,"M-17 -30Q-14 -34 -5 -34Q-11 -31 -11 -20Z M17 -27Q26 -23 24 -17Q15 -17 17 -27Z",Milk);
            Path(c,"M-30 -13L-33 -16L-25 -12Z M27 -13L35 -16L30 -12Z",Pearl);
            Path(c,"M-7 -31Q7 -36 15 -27L6 -29L4 -27L-3 -29Z",Solid("577596"));
            Oval(c,Petal,-17,2.4,5,2.4);Oval(c,Petal,17,2.4,5,2.4);
            Path(c,"M-3 3Q0 6 3 3",null,Line("994357",1.5));
            Oval(c,Milk,7,5,1.28,1.75);
        });
        static readonly Drawing Eye = Layer(delegate(DrawingContext c){
            Oval(c,Night,0,0,4.9,6.2);Oval(c,Fade("1D5487","60DEFF"),0,1,3.9,4.7);
            Path(c,"M-4 -4Q2 -8 7 -6L3 -3Z",Night);
            Oval(c,Milk,-1,-2,1.9,1.85); Oval(c,Milk,2,2,1,1);
        });
        static readonly Drawing Bowl = Layer(delegate(DrawingContext c) {
            Path(c,"M-13 18 Q-12 12 -9 13 Q-6 8 -3 11 Q1 7 4 11 Q10 9 13 18Z",Milk,Gleam);
            Path(c,"M-14 16 Q0 19 14 16 Q10 30 -10 26Z",Fade("80CCE2","274684"),Line("EBFCFF",1.1));
            Path(c,"M-10 20Q-3 23 9 20",null,Gleam);
            Oval(c,Skin,-12,20,4,4);Oval(c,Skin,12,20,4,4);
        });
        static void Girl(DrawingContext c, double t)
        {
            c.PushTransform(new RotateTransform(3*Math.Sin(t*1.75)));
            c.PushTransform(new RotateTransform(8*Math.Sin(t*2.15),15,25));c.DrawDrawing(Fin);c.Pop();
            for(int side=-1;side<=1;side+=2) {
                c.PushTransform(new ScaleTransform(side,1));
                c.PushTransform(new RotateTransform(7*Math.Sin(t*2.6+side),23,-12));
                c.DrawDrawing(HairLock);c.Pop();c.Pop();
            }
            c.DrawDrawing(Dress);
            double blink = Math.Min(1, Math.Abs(t%4.3-2.5)*8);
            for(int side=-1;side<=1;side+=2) {
                c.PushTransform(new TranslateTransform(side*11,-4));
                c.PushTransform(new ScaleTransform(side,Math.Max(.1,blink)));
                c.DrawDrawing(Eye); c.Pop();c.Pop();
            }
            c.PushTransform(new TranslateTransform(0,.8*Math.Sin(t*2.8)));c.DrawDrawing(Bowl);
            c.Pop();c.Pop();
        }
        static readonly Brush Halo = Glow("A87CDEFF");
        static readonly Pen Bubble = Line("A5CDFAFF",.88);
        static readonly Drawing Flash = Layer(delegate(DrawingContext c) {
            Oval(c,Glow("FF89EAFF"),0,0,47,47);
            Path(c,"M0 -28 Q2 -2 22 0 Q2 2 0 28 Q-2 2 -22 0 Q-2 -2 0 -28Z",Milk);
            Path(c,"M18 -20 Q18 -14 24 -14 Q18 -14 18 -8 Q18 -14 12 -14 Q18 -14 18 -20Z",Ice);
        });
        public static void Creature(DrawingContext c, double t, double morph, double facing)
        {
            morph=Math.Min(1,Math.Max(0,morph));
            double glow=4*morph*(1-morph);
            c.PushOpacity(.21+.78*glow);Oval(c,Halo,0,0,96,75);c.Pop();
            // Collapse into a single glint so no double silhouette appears at the midpoint.
            if (morph<.5) {
                double scale=1-2.9*morph*morph;
                c.PushOpacity(1-4*morph*morph);
                c.PushTransform(new ScaleTransform(scale,scale));
                Orca(c,t,facing);c.Pop();c.Pop();
            }
            if (morph>.5) {
                double remain=(1-morph)*(1-morph);
                c.PushOpacity(1-4*remain);
                double scale=1-2.9*remain;
                c.PushTransform(new ScaleTransform(scale,scale));
                Girl(c,t);c.Pop();c.Pop();
            }
            if (glow>.75) {
                double burst=4*glow-3;
                c.PushOpacity(burst*burst);
                c.PushTransform(new RotateTransform((morph-.5)*130));
                c.DrawDrawing(Flash);c.Pop();c.Pop();
            }
            int count = glow>0 ? 24 : 6;
            for(int i=0;i<count;i++) {
                double a = i*2.39996+t*.8, u = (t*.48+i*.317)%1;
                double r=25+u*54, size=1.2+(i%4)*.68;
                double x=Math.Cos(a)*r,y=Math.Sin(a)*r*.76-24*u;
                c.PushOpacity((.32+.68*glow)*Math.Sin(Math.PI*u));
                c.DrawEllipse(null,Bubble,new Point(x,y),size,size);
                Oval(c,Milk,x-.35*size,y-.4*size,size*.24,size*.24);
                c.Pop();
            }
        }
    }
}
