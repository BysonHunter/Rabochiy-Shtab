package ru.rabochiyshtab.app;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.content.SharedPreferences;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.*;
import org.json.*;

public final class TodayWidgetSync extends JobService {
    private static final ExecutorService queue=Executors.newSingleThreadExecutor();
    private final Map<Integer,Future<?>> tasks=new HashMap<>();
    private static final class NoSession extends IOException {}
    @Override public boolean onStartJob(JobParameters p){
        tasks.put(p.getJobId(),queue.submit(()->{try{sync();}finally{new android.os.Handler(getMainLooper()).post(()->{
            if(tasks.remove(p.getJobId())!=null)jobFinished(p,false);
        });}}));
        return true;
    }
    @Override public boolean onStopJob(JobParameters p){
        Future<?> task=tasks.remove(p.getJobId());if(task!=null)task.cancel(true);return false;
    }
    static JSONObject fetch(String path,String cookie) throws IOException,JSONException {
        HttpURLConnection conn=(HttpURLConnection)new URL(TodayWidget.ORIGIN+path).openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setUseCaches(false);
        conn.setConnectTimeout(5000);conn.setReadTimeout(5000);
        conn.setRequestProperty("Accept","application/json");
        conn.setRequestProperty("Cookie",cookie);
        try{
            int status=conn.getResponseCode();
            if(status==401||status==403)throw new NoSession();
            String type=conn.getContentType();
            if(status!=200||type==null||!type.toLowerCase(java.util.Locale.ROOT).startsWith("application/json"))throw new IOException();
            try(InputStream in=conn.getInputStream();ByteArrayOutputStream data=new ByteArrayOutputStream()){
                byte[] b=new byte[8192];int count;
                while((count=in.read(b))!=-1){
                    if(Thread.currentThread().isInterrupted()||data.size()+count>3_000_000)throw new IOException();
                    data.write(b,0,count);
                }
                return new JSONObject(new String(data.toByteArray(),StandardCharsets.UTF_8));
            }
        }finally{conn.disconnect();}
    }
    private void sync(){
        if(!TodayWidget.syncNeeded(this))return;
        SharedPreferences p=TodayWidget.prefs(this);
        String cookie=TodayWidget.cookie(), auth=TodayWidget.identity(cookie);
        if(cookie.isEmpty()){TodayWidget.invalidate(this);AgendaAlerts.clear(this);return;}
        LocalDate day=TodayAgenda.today();
        try{
            JSONObject response=fetch("/api/calendar",cookie);
            JSONObject calendar=response.getJSONObject("data"),profile=response.getJSONObject("profile");
            String key=profile.getString("key");
            boolean notifyDeals=!"marina".equals(profile.optString("calendarRole"));
            JSONObject personal=fetch("/api/tasks",cookie), reminders=fetch("/api/reminders",cookie);
            if(!key.equals(personal.getString("key"))||!key.equals(reminders.getString("key"))
                ||!calendar.optString("taskReset","").equals(personal.optString("reset","")))throw new IOException();
            JSONArray inbox=fetch("/api/incoming",cookie).getJSONArray("items");
            JSONArray mine=personal.getJSONArray("items"), todo=reminders.getJSONArray("items");
            JSONArray rows=TodayAgenda.create(calendar,mine,inbox,todo,day);
            if(valid(cookie,day)){
                if(TodayWidget.ids(this).length>0)p.edit().clear().putString("auth",auth).putString("day",day.toString())
                    .putString("rows",rows.toString()).putLong("stamp",System.currentTimeMillis()).apply();
                if(AgendaAlerts.enabled(this)){
                    long now=System.currentTimeMillis();
                    JSONArray up=new JSONArray();
                    AgendaAlertPlan.append(up,rows,day,now,notifyDeals);
                    for(int i=1;i<=2;i++){
                        LocalDate next=day.plusDays(i);
                        AgendaAlertPlan.append(up,TodayAgenda.create(calendar,mine,inbox,todo,next),next,now,notifyDeals);
                    }
                    if(valid(cookie,day))AgendaAlerts.accept(this,auth,up);
                }
            }
        }catch(NoSession e){
            if(valid(cookie,day)){p.edit().clear().putString("denied",auth).apply();AgendaAlerts.clear(this);}
        }catch(Exception e){
            if(valid(cookie,day))p.edit().putString("error",auth).apply();
        }
        TodayWidget.renderAll(this);
        if(!day.equals(TodayAgenda.today()))TodayWidget.enqueue(this,true);
    }
    private boolean valid(String cookie,LocalDate day){
        return !Thread.currentThread().isInterrupted()&&TodayWidget.syncNeeded(this)
                &&cookie.equals(TodayWidget.cookie())&&day.equals(TodayAgenda.today());
    }
}
