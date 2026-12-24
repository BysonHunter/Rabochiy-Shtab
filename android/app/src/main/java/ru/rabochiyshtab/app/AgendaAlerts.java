package ru.rabochiyshtab.app;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;
import java.time.*;
import java.time.format.DateTimeFormatter;
import org.json.*;

final class AgendaAlerts {
    static final int REQUEST=193;
    static final String CHANNEL="shtab_agenda_reminders";
    static final String FIRE="ru.rabochiyshtab.app.AGENDA_ALERT";
    private static final String DATA="agenda_alert_data", OPTIONS="agenda_alert_options";
    private static final DateTimeFormatter CLOCK=DateTimeFormatter.ofPattern("HH:mm");
    private static SharedPreferences settings(Context c){return c.getSharedPreferences(OPTIONS,Context.MODE_PRIVATE);}
    private static SharedPreferences data(Context c){return c.getSharedPreferences(DATA,Context.MODE_PRIVATE);}
    static boolean enabled(Context c){return settings(c).getBoolean("enabled",false);}
    private static int lead(Context c){return AgendaAlertPlan.lead(settings(c).getInt("lead",15));}
    static NotificationManager manager(Context c){
        NotificationManager m=c.getSystemService(NotificationManager.class);
        NotificationChannel n=new NotificationChannel(CHANNEL,"Напоминания о событиях",NotificationManager.IMPORTANCE_HIGH);
        n.setDescription("Ближайшие пары, задачи и дела по времени");
        n.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        m.createNotificationChannel(n);
        return m;
    }
    private static boolean allowed(Context c){
        if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return false;
        NotificationManager m=manager(c);
        return m.areNotificationsEnabled()&&m.getNotificationChannel(CHANNEL).getImportance()!=NotificationManager.IMPORTANCE_NONE;
    }
    private static PendingIntent alarm(Context c){
        return PendingIntent.getBroadcast(c,816,new Intent(c,AgendaAlertReceiver.class).setAction(FIRE),
                PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    }
    private static boolean exact(Context c){return Build.VERSION.SDK_INT<31||c.getSystemService(AlarmManager.class).canScheduleExactAlarms();}
    static synchronized void clear(Context c){
        data(c).edit().clear().apply();
        c.getSystemService(AlarmManager.class).cancel(alarm(c));
        c.getSystemService(NotificationManager.class).cancel(817);
    }
    static synchronized void accept(Context c,String hash,JSONArray items){
        if(!enabled(c)||hash.isEmpty()||!hash.equals(TodayWidget.identity(TodayWidget.cookie())))return;
        SharedPreferences p=data(c);
        boolean same=hash.equals(p.getString("account",""));
        if(!same)c.getSystemService(NotificationManager.class).cancel(817);
        p.edit().putInt("policy",1).putString("account",hash).putString("items",items.toString())
                .putString("sent",same?sent(p).toString():"{}").apply();
        reschedule(c,false);
    }
    private static JSONObject sent(SharedPreferences p){
        JSONObject out=new JSONObject();
        try{
            JSONObject list=new JSONObject(p.getString("sent","{}"));
            long min=System.currentTimeMillis()-86_400_000L;
            for(java.util.Iterator<String> it=list.keys();it.hasNext();){String k=it.next();long t=list.optLong(k);if(t>=min)out.put(k,t);}
        }catch(JSONException ignored){}
        return out;
    }
    static synchronized void reschedule(Context c,boolean deliver){
        AlarmManager alarms=c.getSystemService(AlarmManager.class);
        PendingIntent pi=alarm(c);alarms.cancel(pi);
        if(!enabled(c))return;
        SharedPreferences p=data(c);
        String account=p.getString("account","");
        if(account.isEmpty())return;
        if(!account.equals(TodayWidget.identity(TodayWidget.cookie()))){clear(c);return;}
        if(p.getInt("policy",0)!=1){
            // Do not fire a pre-upgrade alarm until the authenticated profile has synced.
            c.getSystemService(NotificationManager.class).cancel(817);
            TodayWidget.enqueue(c,true);
            return;
        }
        if(!allowed(c))return;
        try{
            long now=System.currentTimeMillis();
            JSONArray rows=new JSONArray(p.getString("items","[]"));
            JSONObject marks=sent(p);
            AgendaAlertPlan.Slot slot=AgendaAlertPlan.next(rows,marks,now);
            if(slot!=null&&deliver&&slot.alarm(lead(c))<=now){
                for(JSONObject item:slot.items)marks.put(item.getString("key"),slot.at);
                p.edit().putString("sent",marks.toString()).apply();
                if(account.equals(TodayWidget.identity(TodayWidget.cookie())))show(c,slot);
                slot=AgendaAlertPlan.next(rows,marks,System.currentTimeMillis());
            }
            if(slot==null)return;
            long trigger=Math.max(System.currentTimeMillis()+1000,slot.alarm(lead(c)));
            if(trigger>=slot.at)return;
            if(exact(c)){
                try{alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,trigger,pi);return;}
                catch(SecurityException ignored){}
            }
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,trigger,pi);
        }catch(JSONException ignored){}
    }
    private static void show(Context c,AgendaAlertPlan.Slot slot){
        String time=Instant.ofEpochMilli(slot.at).atZone(TodayAgenda.ZONE).format(CLOCK)+" МСК";
        JSONObject first=slot.items.get(0);
        String kind=first.optString("kind");
        String label="lesson".equals(kind)?"Пара":"reminder".equals(kind)?"Дело":"Задача";
        String title=slot.items.size()==1?label+" в "+time:"События в "+time;
        String line=first.optString("title");
        if(slot.items.size()>1)line+="  ·  ещё "+(slot.items.size()-1);
        post(c,title,line,817);
    }
    private static void post(Context c,String title,String body,int id){
        NotificationManager m=manager(c);
        Intent open=new Intent(c,MainActivity.class).setAction(TodayWidget.OPEN)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi=PendingIntent.getActivity(c,818,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification hidden=new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.icon_calendar_mono)
                .setContentTitle("Рабочий штаб").setContentText("Напоминание о событии").build();
        m.notify(id,new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.icon_calendar_mono)
                .setContentTitle(title).setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body))
                .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE)
                .setPublicVersion(hidden).setContentIntent(pi).setAutoCancel(true).build());
    }
    static void permission(Activity a){
        if(allowed(a)){TodayWidget.enqueue(a,true);reschedule(a,false);}
        else Toast.makeText(a,"Android не разрешил уведомления для Штаба.",Toast.LENGTH_LONG).show();
    }
    static void menu(Activity a){
        String status=!enabled(a)?"Напоминания выключены.":!allowed(a)?"Android блокирует уведомления.":exact(a)?"Точные сигналы разрешены.":"Без разрешения на точные сигналы Android может задерживать напоминания.";
        String[] choices={enabled(a)?"Выключить напоминания":"Включить напоминания","За сколько напоминать: "+lead(a)+" мин",
            "Настройки уведомлений Android","Точные сигналы","Проверить уведомление"};
        new AlertDialog.Builder(a).setTitle("Напоминания о событиях")
            .setItems(choices,(d,k)->{
                if(k==0){
                    boolean enable=!enabled(a);settings(a).edit().putBoolean("enabled",enable).apply();
                    if(!enable){clear(a);TodayWidget.stopIfUnused(a);return;}
                    if(Build.VERSION.SDK_INT>=33&&a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
                        a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},REQUEST);
                    else permission(a);
                }else if(k==1){
                    String[] labels={"5 минут","10 минут","15 минут","30 минут","60 минут"};
                    int i=0;while(AgendaAlertPlan.LEADS[i]!=lead(a))i++;
                    new AlertDialog.Builder(a).setTitle("За сколько до начала")
                        .setSingleChoiceItems(labels,i,(dialog,choice)->{
                            settings(a).edit().putInt("lead",AgendaAlertPlan.LEADS[choice]).apply();
                            reschedule(a,false);TodayWidget.enqueue(a,true);dialog.dismiss();
                        }).setNegativeButton("Отмена",null).show();
                }else if(k==2){
                    manager(a);
                    boolean permission=Build.VERSION.SDK_INT<33||a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED;
                    Intent i=new Intent(permission?Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS:Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(Settings.EXTRA_APP_PACKAGE,a.getPackageName()).putExtra(Settings.EXTRA_CHANNEL_ID,CHANNEL);
                    a.startActivity(i);
                }else if(k==3){
                    if(Build.VERSION.SDK_INT>=31&&!exact(a)){
                        try{a.startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:"+a.getPackageName())));}
                        catch(ActivityNotFoundException e){Toast.makeText(a,"Открой в настройках Android «Будильники и напоминания».",Toast.LENGTH_LONG).show();}
                    }else Toast.makeText(a,"Точные сигналы уже разрешены.",Toast.LENGTH_SHORT).show();
                }else if(allowed(a))post(a,"Рабочий штаб","Проверка: напоминания видны в Android.",819);
                else Toast.makeText(a,"Сначала разреши уведомления в Android.",Toast.LENGTH_LONG).show();
            }).setNegativeButton("Закрыть",null)
            .setTitle("Напоминания · "+(enabled(a)?lead(a)+" мин":"выключены"))
            .setNeutralButton("Статус",(d,w)->new AlertDialog.Builder(a).setTitle("Напоминания").setMessage(status)
                    .setPositiveButton("ОК",null).show()).show();
    }
}
