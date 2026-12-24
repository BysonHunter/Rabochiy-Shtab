package ru.rabochiyshtab.app;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.*;

public final class TodayWidgetSettings extends Activity {
    private static final int PAPER=0xfff3f5f9, INK=0xff132844, SUB=0xff4d6079, BLUE=0xff2456aa;
    private static final String THEME="draftTheme", OPACITY="draftOpacity";
    private int id,theme,opacity;
    private TextView opacityLabel, previewKicker,previewTitle,previewDetail,previewMark;
    private LinearLayout preview;

    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private TextView text(String value,int sp,int color,boolean bold){
        TextView v=new TextView(this);
        v.setText(value);v.setTextSize(sp);v.setTextColor(color);
        if(bold)v.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        return v;
    }
    private void add(LinearLayout l,View child,int margin){
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(margin);l.addView(child,lp);
    }
    private GradientDrawable shape(int[] colors,int radius){
        GradientDrawable bg=new GradientDrawable(GradientDrawable.Orientation.TL_BR,colors);
        bg.setCornerRadius(dp(radius));return bg;
    }
    private void redraw(){
        WidgetAppearance.Palette p=WidgetAppearance.palette(theme);
        Drawable bg=getDrawable(p.bg).mutate();
        bg.setAlpha(WidgetAppearance.imageAlpha(opacity));
        // Only the background drawable gets alpha, not the text or the container.
        preview.setBackground(bg);
        previewKicker.setTextColor(p.accent);previewTitle.setTextColor(p.text);previewDetail.setTextColor(p.secondary);
        previewMark.setTextColor(p.mark("lesson"));
        opacityLabel.setText("Прозрачность фона: "+(100-opacity)+"%");
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        id=getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,AppWidgetManager.INVALID_APPWIDGET_ID);
        Intent result=new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);
        setResult(RESULT_CANCELED,result);
        AppWidgetManager manager=AppWidgetManager.getInstance(this);
        AppWidgetProviderInfo info=manager.getAppWidgetInfo(id);
        if(id==AppWidgetManager.INVALID_APPWIDGET_ID||info==null||
                !new ComponentName(this,TodayWidget.class).equals(info.provider)){finish();return;}

        theme=saved==null?WidgetAppearance.theme(this,id):WidgetAppearance.sanitizeTheme(saved.getInt(THEME));
        opacity=saved==null?WidgetAppearance.opacity(this,id):WidgetAppearance.sanitizeOpacity(saved.getInt(OPACITY));
        ScrollView scroll=new ScrollView(this);
        scroll.setFillViewport(true);scroll.setBackgroundColor(PAPER);
        scroll.setClipToPadding(false);
        scroll.setOnApplyWindowInsetsListener((v,insets)->{
            v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        LinearLayout content=new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(20),dp(20),dp(20),dp(20));
        scroll.addView(content,new ScrollView.LayoutParams(-1,-2));
        setContentView(scroll);

        add(content,text("Штаб · Сегодня",26,INK,true),0);
        add(content,text("Оформление только этого виджета",14,SUB,false),4);
        add(content,text("ПРЕДПРОСМОТР",11,BLUE,true),20);
        FrameLayout wallpaper=new FrameLayout(this);
        wallpaper.setPadding(dp(14),dp(14),dp(14),dp(14));
        wallpaper.setBackground(shape(new int[]{0xffa5bccd,0xffd0c3b0,0xff616987},20));
        preview=new LinearLayout(this);
        preview.setOrientation(LinearLayout.VERTICAL);
        preview.setPadding(dp(14),dp(12),dp(14),dp(12));
        wallpaper.addView(preview,new FrameLayout.LayoutParams(-1,-2));
        previewKicker=text("ШТАБ  /  СЕГОДНЯ",11,INK,true);
        previewTitle=text("Вт, 8 декабря",20,INK,true);
        previewMark=text("▦",18,INK,true);
        previewDetail=text("09:50–11:20 · Пара · Операционные системы",13,INK,false);
        add(preview,previewKicker,0);add(preview,previewTitle,2);
        LinearLayout row=new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.addView(previewMark,new LinearLayout.LayoutParams(dp(26),-2));
        row.addView(previewDetail,new LinearLayout.LayoutParams(0,-2,1));
        add(preview,row,8);add(content,wallpaper,8);

        add(content,text("Цветовая схема",17,INK,true),18);
        RadioGroup choices=new RadioGroup(this);
        int[] optionIds=new int[WidgetAppearance.NAMES.length];
        ColorStateList tint=new ColorStateList(new int[][]{new int[]{android.R.attr.state_checked},new int[]{}},new int[]{BLUE,SUB});
        for(int i=0;i<optionIds.length;i++){
            RadioButton b=new RadioButton(this);b.setId(View.generateViewId());optionIds[i]=b.getId();
            b.setText(WidgetAppearance.NAMES[i]);b.setTextSize(15);b.setTextColor(INK);
            b.setButtonTintList(tint);b.setMinHeight(dp(44));choices.addView(b,new RadioGroup.LayoutParams(-1,-2));
        }
        choices.check(optionIds[theme]);
        choices.setOnCheckedChangeListener((g,checked)->{
            for(int i=0;i<optionIds.length;i++)if(optionIds[i]==checked){theme=i;redraw();break;}
        });
        add(content,choices,4);
        opacityLabel=text("",17,INK,true);
        add(content,opacityLabel,14);
        SeekBar slider=new SeekBar(this);
        slider.setMax(100);slider.setProgress(100-opacity);
        slider.setProgressTintList(ColorStateList.valueOf(BLUE));slider.setThumbTintList(ColorStateList.valueOf(BLUE));
        slider.setContentDescription("Прозрачность фона в процентах");
        slider.setMinHeight(dp(42));
        slider.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            @Override public void onProgressChanged(SeekBar s,int progress,boolean user){opacity=100-progress;redraw();}
            @Override public void onStartTrackingTouch(SeekBar s){}
            @Override public void onStopTrackingTouch(SeekBar s){}
        });
        add(content,slider,2);
        add(content,text("Чем выше процент, тем сильнее видны обои. Текст и значки остаются непрозрачными.",13,SUB,false),2);
        Button save=new Button(this);
        save.setText("Сохранить");save.setTextColor(Color.WHITE);
        save.setBackgroundTintList(ColorStateList.valueOf(BLUE));
        save.setOnClickListener(v->{
            AppWidgetProviderInfo current=manager.getAppWidgetInfo(id);
            if(current!=null&&new ComponentName(this,TodayWidget.class).equals(current.provider)){
                WidgetAppearance.save(this,id,theme,opacity);
                TodayWidget.render(this,manager,id);
                TodayWidget.enqueue(this,true);
                setResult(RESULT_OK,result);
            }
            finish();
        });
        add(content,save,14);
        Button cancel=new Button(this,null,android.R.attr.borderlessButtonStyle);
        cancel.setText("Отмена");cancel.setTextColor(BLUE);cancel.setOnClickListener(v->finish());
        add(content,cancel,2);
        redraw();
    }
    @Override protected void onSaveInstanceState(Bundle out){
        super.onSaveInstanceState(out);out.putInt(THEME,theme);out.putInt(OPACITY,opacity);
    }
}
