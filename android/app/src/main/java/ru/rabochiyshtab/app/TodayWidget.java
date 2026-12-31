package ru.rabochiyshtab.app;

import android.app.PendingIntent;
import android.app.job.*;
import android.appwidget.*;
import android.content.*;
import android.net.Uri;
import android.view.View;
import android.webkit.CookieManager;
import android.widget.RemoteViews;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.regex.*;
import org.json.*;

public final class TodayWidget extends AppWidgetProvider {
    static final String ORIGIN="https://shtab.example.invalid";
    static final String OPEN="ru.rabochiyshtab.app.OPEN_TODAY_WIDGET", REFRESH="ru.rabochiyshtab.app.REFRESH_TODAY_WIDGET";
    static final String PREFERENCES="today_widget";
    static final int PERIODIC=7142, IMMEDIATE=7143;
    private static final Pattern SESSION=Pattern.compile("(?:^|;\\s*)(__Host-shtab=[0-9a-f]{64})(?=;|$)");
    private static final DateTimeFormatter DATE=DateTimeFormatter.ofPattern("EEE, d MMMM",TodayAgenda.RU);
    static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREFERENCES,Context.MODE_PRIVATE);}
    static String cookie(){
        try{
            String cookies=CookieManager.getInstance().getCookie(ORIGIN+"/");
            if(cookies==null)return "";
            Matcher m=SESSION.matcher(cookies);return m.find()?m.group(1):"";
        }catch(RuntimeException e){return "";}
    }
    static String identity(String cookie){
        if(cookie.isEmpty())return "";
        try{
            byte[] d=MessageDigest.getInstance("SHA-256").digest(cookie.getBytes(StandardCharsets.UTF_8));
            return android.util.Base64.encodeToString(d,android.util.Base64.NO_WRAP);
        }catch(java.security.NoSuchAlgorithmException e){throw new AssertionError(e);}
    }
    static int[] ids(Context c){
        return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,TodayWidget.class));
    }
    static JSONArray rows(Context c){
        SharedPreferences p=prefs(c);String auth=identity(cookie());
        if(auth.isEmpty()||!auth.equals(p.getString("auth",""))||!TodayAgenda.today().toString().equals(p.getString("day","")))return new JSONArray();
        try{return new JSONArray(p.getString("rows","[]"));}catch(JSONException e){return new JSONArray();}
    }
    static void invalidate(Context c){
        if(ids(c).length==0)return;
        prefs(c).edit().clear().apply();
        renderAll(c);
    }
    static boolean syncNeeded(Context c){return AgendaAlerts.enabled(c)||ids(c).length>0;}
    static void stopIfUnused(Context c){
        if(syncNeeded(c))return;
        JobScheduler js=c.getSystemService(JobScheduler.class);js.cancel(PERIODIC);js.cancel(IMMEDIATE);
    }
    static void enqueue(Context c,boolean manual){
        if(!syncNeeded(c)||cookie().isEmpty())return;
        JobScheduler js=c.getSystemService(JobScheduler.class);
        ComponentName service=new ComponentName(c,TodayWidgetSync.class);
        if(js.getPendingJob(PERIODIC)==null)js.schedule(new JobInfo.Builder(PERIODIC,service)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(30*60*1000L).build());
        if(js.getPendingJob(IMMEDIATE)==null)
            js.schedule(new JobInfo.Builder(IMMEDIATE,service).setMinimumLatency(manual?0:1000).setOverrideDeadline(manual?1500:7000).build());
    }
    static void renderAll(Context c){
        AppWidgetManager manager=AppWidgetManager.getInstance(c);
        for(int id:ids(c))render(c,manager,id);
    }
    static boolean compact(int width,int height,float fontScale){
        return (width>0&&width<250)||(height>0&&height<160)||fontScale>=1.3f;
    }
    static void render(Context c,AppWidgetManager manager,int id){
        SharedPreferences p=prefs(c);String auth=identity(cookie());
        boolean noSession=auth.isEmpty()||auth.equals(p.getString("denied",""));
        boolean cached=!noSession&&auth.equals(p.getString("auth",""))&&TodayAgenda.today().toString().equals(p.getString("day",""));
        android.os.Bundle options=manager.getAppWidgetOptions(id);
        int width=options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,0);
        int height=options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,0);
        boolean compact=compact(width,height,c.getResources().getConfiguration().fontScale);
        RemoteViews v=new RemoteViews(c.getPackageName(),compact?R.layout.widget_today_compact:R.layout.widget_today);
        WidgetAppearance.Palette palette=WidgetAppearance.palette(WidgetAppearance.theme(c,id));
        v.setImageViewResource(R.id.widget_background,palette.bg);
        v.setInt(R.id.widget_background,"setImageAlpha",WidgetAppearance.imageAlpha(WidgetAppearance.opacity(c,id)));
        v.setTextColor(R.id.widget_eyebrow,palette.accent);
        v.setTextColor(R.id.widget_date,palette.text);
        v.setTextColor(R.id.widget_empty,palette.secondary);
        v.setTextColor(R.id.widget_status,palette.secondary);
        v.setInt(R.id.widget_divider,"setBackgroundColor",palette.divider);
        v.setInt(R.id.widget_refresh,"setColorFilter",palette.accent);
        v.setInt(R.id.widget_settings,"setColorFilter",palette.accent);
        Intent settings=new Intent(c,TodayWidgetSettings.class)
            .setAction(AppWidgetManager.ACTION_APPWIDGET_CONFIGURE)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id);
        v.setOnClickPendingIntent(R.id.widget_settings,PendingIntent.getActivity(c,id,settings,
            PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
        String date=TodayAgenda.today().format(DATE);
        v.setTextViewText(R.id.widget_date,date.substring(0,1).toUpperCase(TodayAgenda.RU)+date.substring(1));
        boolean error=auth.equals(p.getString("error","_"));
        String empty=noSession?"Войди в «Рабочий штаб»":cached?"На сегодня ничего не запланировано":error?"Не удалось обновить план":"Загружаю план…";
        String status="";
        if(cached){
            String stamp=java.time.Instant.ofEpochMilli(p.getLong("stamp",0)).atZone(TodayAgenda.ZONE).format(DateTimeFormatter.ofPattern("HH:mm"));
            status=(error?"Сохранённый план · ":"Обновлено в ")+stamp+" МСК";
        }else if(error&&!noSession)status="Попробуй нажать ↻";
        v.setTextViewText(R.id.widget_status,status);
        v.setViewVisibility(R.id.widget_status,status.isEmpty()?View.GONE:View.VISIBLE);
        v.setTextViewText(R.id.widget_empty,empty);
        Intent open=new Intent(c,MainActivity.class).setAction(OPEN).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        v.setOnClickPendingIntent(R.id.widget_open,PendingIntent.getActivity(c,471,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
        v.setOnClickPendingIntent(R.id.widget_empty,PendingIntent.getActivity(c,471,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
        v.setPendingIntentTemplate(R.id.widget_rows,PendingIntent.getActivity(c,472,open,PendingIntent.FLAG_MUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
        Intent refresh=new Intent(c,TodayWidget.class).setAction(REFRESH);
        v.setOnClickPendingIntent(R.id.widget_refresh,PendingIntent.getBroadcast(c,473,refresh,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
        Intent adapter=new Intent(c,TodayWidgetRows.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,id)
                .setData(Uri.parse("shtab-widget://today/"+id));
        v.setRemoteAdapter(R.id.widget_rows,adapter);
        v.setEmptyView(R.id.widget_rows,R.id.widget_empty);
        manager.updateAppWidget(id,v);
        manager.notifyAppWidgetViewDataChanged(id,R.id.widget_rows);
    }
    @Override public void onReceive(Context c,Intent i){
        super.onReceive(c,i);
        if(REFRESH.equals(i.getAction()))enqueue(c,true);
        else if(Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())){
            renderAll(c);AgendaAlerts.reschedule(c,false);enqueue(c,false);
        }
    }
    @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){
        for(int id:ids)render(c,m,id);
        enqueue(c,true);
    }
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager manager,int id,android.os.Bundle options){
        super.onAppWidgetOptionsChanged(c,manager,id,options);
        render(c,manager,id);
    }
    @Override public void onDeleted(Context c,int[] ids){
        for(int id:ids)WidgetAppearance.remove(c,id);
    }
    @Override public void onDisabled(Context c){
        stopIfUnused(c);
        prefs(c).edit().clear().apply();
    }
}
