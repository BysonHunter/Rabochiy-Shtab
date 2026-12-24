package ru.rabochiyshtab.app;

import android.content.Context;
import android.content.SharedPreferences;

final class WidgetAppearance {
    private static final String STORE="today_widget_appearance";
    static final int DEFAULT_THEME=3;
    static final int DEFAULT_OPACITY=100;
    static final String[] NAMES={"Вермеер · светлая","Вермеер · тёмная","Стимпанк · светлая","Стимпанк · тёмная"};
    static final class Palette {
        final int bg, text, secondary, accent, divider;
        private final int lesson, task, reminder, purchase;
        Palette(int bg,int text,int secondary,int accent,int divider,int lesson,int task,int reminder,int purchase){
            this.bg=bg;this.text=text;this.secondary=secondary;this.accent=accent;this.divider=divider;
            this.lesson=lesson;this.task=task;this.reminder=reminder;this.purchase=purchase;
        }
        int mark(String kind){
            switch(kind){case "lesson":return lesson;case "reminder":return reminder;case "purchase":return purchase;default:return task;}
        }
    }
    private static final Palette[] PALETTES={
        new Palette(R.drawable.widget_vermeer_light,0xff29201d,0xff534735,0xff705022,0xffaf9471,0xff774a15,0xff26477a,0xff694475,0xff8a4020),
        new Palette(R.drawable.widget_vermeer_dark,0xfffaf0df,0xffdfcebc,0xffedc18a,0xff685449,0xffedc18a,0xffa4c8ee,0xffe6b6d2,0xffffb180),
        new Palette(R.drawable.widget_steam_light,0xff162a45,0xff344962,0xff694821,0xff91a2bc,0xff79531b,0xff244d80,0xff604478,0xff874328),
        new Palette(R.drawable.widget_today_bg,0xfffaf2e5,0xffc0cde0,0xffeac992,0xff445771,0xffeac992,0xffa4c8ff,0xffeab4f0,0xfff7b783)
    };
    static int sanitizeTheme(int t){return t>=0&&t<PALETTES.length?t:DEFAULT_THEME;}
    static int sanitizeOpacity(int p){return Math.max(0,Math.min(100,p));}
    static int imageAlpha(int opacity){return (sanitizeOpacity(opacity)*255+50)/100;}
    static Palette palette(int t){return PALETTES[sanitizeTheme(t)];}
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences(STORE,Context.MODE_PRIVATE);}
    static int theme(Context c,int id){return sanitizeTheme(prefs(c).getInt("theme."+id,DEFAULT_THEME));}
    static int opacity(Context c,int id){return sanitizeOpacity(prefs(c).getInt("opacity."+id,DEFAULT_OPACITY));}
    static void save(Context c,int id,int t,int p){prefs(c).edit().putInt("theme."+id,sanitizeTheme(t)).putInt("opacity."+id,sanitizeOpacity(p)).apply();}
    static void remove(Context c,int id){prefs(c).edit().remove("theme."+id).remove("opacity."+id).apply();}
}
