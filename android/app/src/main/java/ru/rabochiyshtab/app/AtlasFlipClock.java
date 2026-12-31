package ru.rabochiyshtab.app;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.SystemClock;
import android.view.View;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** A tiny, native split-flap clock. Draws only while visible, retaining no data beyond current time. */
final class AtlasFlipClock extends View {
    private static final DateTimeFormatter READING=DateTimeFormatter.ofPattern("HHmm",Locale.ROOT).withZone(ZoneId.of("Europe/Moscow"));
    private static final long FLIP_MS=360;
    private static final int CREAM=Color.rgb(255,245,224),TOP=Color.rgb(43,58,77),BOTTOM=Color.rgb(23,37,54),EDGE=Color.rgb(142,118,77);
    private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect=new RectF();
    private final Paint.FontMetrics fm=new Paint.FontMetrics();
    private String previous="",shown="";
    private long minute=Long.MIN_VALUE,animationStart;
    AtlasFlipClock(Context c){
        super(c);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
        p.setTypeface(Typeface.create("sans-serif-condensed",Typeface.BOLD));p.setTextAlign(Paint.Align.CENTER);
    }
    @Override protected void onDraw(Canvas canvas){
        super.onDraw(canvas);
        long epoch=System.currentTimeMillis(),up=SystemClock.uptimeMillis(),nextMinute=epoch/60_000L;
        boolean animations=ValueAnimator.areAnimatorsEnabled();
        if(nextMinute!=minute){
            String value=READING.format(Instant.ofEpochMilli(epoch));
            previous=animations&&minute!=Long.MIN_VALUE&&nextMinute==minute+1?shown:value;
            shown=value;minute=nextMinute;animationStart=up;
            setContentDescription("Текущее время "+value.substring(0,2)+":"+value.substring(2)+", МСК");
        }
        if(shown.length()!=4)return;
        float phase=previous.equals(shown)?1:Math.min(1f,(float)(up-animationStart)/FLIP_MS);
        float density=getResources().getDisplayMetrics().density;
        float width=getWidth(),height=getHeight();
        float gap=Math.max(1f,density),colon=Math.max(5f,6*density);
        float tileWidth=(width-colon-2*gap-2*density)/4;
        if(tileWidth<=0||height<=0)return;
        float tileHeight=Math.min(height-2*density,tileWidth*1.7f);
        float y=(height-tileHeight)/2,start=density;
        p.setTextSize(Math.min(tileWidth*1.12f,tileHeight*.75f));p.getFontMetrics(fm);
        for(int i=0;i<4;i++){
            float x=start+i*tileWidth+(i>=1?gap:0)+(i>=2?colon:0)+(i>=3?gap:0);
            tile(canvas,x,y,tileWidth,tileHeight,previous.charAt(i),shown.charAt(i),phase);
        }
        // A slow 1 Hz pair of dots, steady when system animations are disabled.
        float center=start+2*tileWidth+gap+colon/2;
        p.setStyle(Paint.Style.FILL);p.setColor(!animations||epoch/1000%2==0?CREAM:EDGE);
        p.setAlpha(!animations||epoch/1000%2==0?255:125);
        float r=Math.max(1f,1.05f*density);
        canvas.drawCircle(center,height*.42f,r,p);canvas.drawCircle(center,height*.58f,r,p);p.setAlpha(255);
        if(isShown()&&getWindowVisibility()==VISIBLE){
            if(phase<1&&animations)postInvalidateOnAnimation();
            else postInvalidateDelayed(1000L-epoch%1000L+12L);
        }
    }
    private void tile(Canvas c,float x,float y,float w,float h,char old,char value,float phase){
        if(old==value||phase>=1){drawBase(c,x,y,w,h,value);}
        else if(phase<.5f){
            drawHalf(c,x,y,w,h,value,true,1f);drawHalf(c,x,y,w,h,old,false,1f);
            drawHalf(c,x,y,w,h,old,true,Math.max(.02f,1-2*phase));
        }else{
            drawHalf(c,x,y,w,h,value,true,1f);drawHalf(c,x,y,w,h,old,false,1f);
            drawHalf(c,x,y,w,h,value,false,Math.max(.02f,2*phase-1));
        }
        p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(Math.max(.6f,getResources().getDisplayMetrics().density*.7f));p.setColor(EDGE);
        rect.set(x+.4f,y+.4f,x+w-.4f,y+h-.4f);c.drawRoundRect(rect,2*getResources().getDisplayMetrics().density,2*getResources().getDisplayMetrics().density,p);
        p.setStyle(Paint.Style.FILL);p.setColor(Color.rgb(13,25,39));
        c.drawRect(x+.6f,y+h/2-.45f,x+w-.6f,y+h/2+.45f,p);
    }
    private void drawHalf(Canvas c,float x,float y,float w,float h,char value,boolean top,float scale){
        int n=c.save();float mid=y+h/2;
        c.clipRect(x,top?y:mid,x+w,top?mid:y+h);
        c.scale(1f,scale,x+w/2,mid);drawBase(c,x,y,w,h,value);c.restoreToCount(n);
    }
    private void drawBase(Canvas c,float x,float y,float w,float h,char value){
        float radius=2*getResources().getDisplayMetrics().density;
        p.setStyle(Paint.Style.FILL);rect.set(x,y,x+w,y+h);p.setColor(BOTTOM);c.drawRoundRect(rect,radius,radius,p);
        int save=c.save();c.clipRect(x,y,x+w,y+h/2);p.setColor(TOP);c.drawRoundRect(rect,radius,radius,p);c.restoreToCount(save);
        p.setColor(CREAM);c.drawText(String.valueOf(value),x+w/2,y+h/2-(fm.ascent+fm.descent)/2,p);
    }
    @Override protected void onVisibilityChanged(View changed,int visibility){super.onVisibilityChanged(changed,visibility);if(visibility==VISIBLE)invalidate();}
    @Override protected void onWindowVisibilityChanged(int visibility){super.onWindowVisibilityChanged(visibility);if(visibility==VISIBLE)invalidate();}
}
