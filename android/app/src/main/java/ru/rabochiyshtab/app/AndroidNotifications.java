package ru.rabochiyshtab.app;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.CookieManager;
import android.widget.Toast;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import org.json.JSONObject;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class AndroidNotifications {
    static final int REQUEST=192;
    private static final String ORIGIN="https://rabochiy-shtab-private.pages.dev";
    private static final ExecutorService NETWORK=Executors.newSingleThreadExecutor();
    private final Activity activity;
    private final SharedPreferences prefs;
    private boolean signedIn=false, testing=false;
    private int generation;

    AndroidNotifications(Activity a){activity=a;prefs=a.getSharedPreferences("android_notifications",Context.MODE_PRIVATE);}
    boolean available(){return !FirebaseApp.getApps(activity).isEmpty();}
    boolean enabled(){return prefs.getBoolean("enabled",false);}
    private boolean permitted(){return Build.VERSION.SDK_INT<33||activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED;}
    private String cookie(){
        String value=CookieManager.getInstance().getCookie(ORIGIN+"/");
        return value!=null&&value.matches("(?s)(?:.*;\\s*)?__Host-shtab=[0-9a-f]{64}(?:;.*)?")?value:null;
    }
    void page(String path){
        if("/login".equals(path)||"/setup".equals(path)){
            signedIn=false;++generation;prefs.edit().remove("binding").apply();
            ShtabMessages.channel(activity).cancelAll();return;
        }
        signedIn="/".equals(path)||"/index.html".equals(path);
        if(signedIn&&enabled())sync(false);
    }
    void toggle(){
        if(!available()){toast("Push ещё не настроен.");return;}
        if(!signedIn||cookie()==null){toast("Сначала войди в Штаб.");return;}
        if(enabled()){
            ++generation;String previous=prefs.getString("token",""), session=cookie();
            prefs.edit().putBoolean("enabled",false).remove("binding").remove("token").apply();
            FirebaseMessaging.getInstance().setAutoInitEnabled(false);
            ShtabMessages.channel(activity).cancelAll();
            if(!previous.isEmpty())NETWORK.execute(()->{
                try{send("DELETE",previous,null,session);}catch(Exception ignored){}
                FirebaseMessaging.getInstance().deleteToken();
            });
            toast("Push отключены.");return;
        }
        if(!permitted()){activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},REQUEST);return;}
        enable();
    }
    void permission(){if(permitted())enable();else toast("Уведомления не разрешены в Android.");}
    private void enable(){
        prefs.edit().putBoolean("enabled",true).apply();
        ShtabMessages.channel(activity);
        FirebaseMessaging.getInstance().setAutoInitEnabled(true);
        sync(true);
    }
    private void sync(boolean inform){
        if(!available()||!enabled()||!permitted()||!signedIn||testing)return;
        final String session=cookie();if(session==null)return;
        String old=prefs.getString("binding","");
        if(old.isEmpty()){old=UUID.randomUUID().toString();prefs.edit().putString("binding",old).apply();}
        final String binding=old;final int g=++generation;
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(activity, task->{
            if(g!=generation||!enabled()||!session.equals(cookie()))return;
            if(!task.isSuccessful()||task.getResult()==null){if(inform)toast("Не удалось включить push. Проверь интернет и сервисы Google.");return;}
            final String token=task.getResult();prefs.edit().putString("token",token).apply();
            NETWORK.execute(()->{
                int code;
                try{code=send("PUT",token,binding,session);}catch(Exception err){code=0;}
                final int result=code;
                activity.runOnUiThread(()->{
                    if(g!=generation||!inform)return;
                    toast(result==200?"Push включены.":result==503?"Сервер push ещё не подключён.":"Не удалось включить push. Повтори позже.");
                });
            });
        });
    }
    void resume(){
        if(signedIn&&enabled())sync(false);
    }
    void settings(){
        android.app.NotificationManager nm=ShtabMessages.channel(activity);
        boolean appEnabled=nm.areNotificationsEnabled()&&permitted();
        android.content.Intent i=new android.content.Intent(appEnabled
            ? android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS
            : android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
        i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,activity.getPackageName());
        if(appEnabled)i.putExtra(android.provider.Settings.EXTRA_CHANNEL_ID,ShtabMessages.CHANNEL);
        activity.startActivity(i);
    }
    void test(){
        if(testing)return;
        if(!available()){toast("Службы push недоступны в этой версии приложения.");return;}
        if(!signedIn||cookie()==null){toast("Сначала войди в Штаб.");return;}
        if(!enabled()){toast("Сначала выбери «Включить push».");return;}
        android.app.NotificationManager nm=ShtabMessages.channel(activity);
        android.app.NotificationChannel channel=nm.getNotificationChannel(ShtabMessages.CHANNEL);
        if(!permitted()||!nm.areNotificationsEnabled()||channel==null||channel.getImportance()==android.app.NotificationManager.IMPORTANCE_NONE){
            new android.app.AlertDialog.Builder(activity).setTitle("Android блокирует уведомления")
              .setMessage("Разреши уведомления для «Рабочего штаба» и для категории «Уведомления Штаба».")
              .setPositiveButton("Открыть настройки",(d,w)->{
                  android.content.Intent i=new android.content.Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                  i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,activity.getPackageName());
                  activity.startActivity(i);
              }).setNegativeButton("Закрыть",null).show();
            return;
        }
        final String session=cookie();
        String old=prefs.getString("binding","");
        if(old.isEmpty()){old=UUID.randomUUID().toString();prefs.edit().putString("binding",old).apply();}
        final String binding=old;testing=true;
        final int g=++generation;
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(activity.getMainExecutor(),task->{
            if(g!=generation||!enabled()||!session.equals(cookie())){testing=false;return;}
            if(!task.isSuccessful()||task.getResult()==null){testing=false;showTest("Не удалось зарегистрировать телефон в Firebase. Проверь интернет и сервисы Google Play.");return;}
            final String token=task.getResult();prefs.edit().putString("token",token).apply();
            NETWORK.execute(()->{
                String status;
                try{
                    int rc=send("PUT",token,binding,session);
                    status=rc==200?testSend(token,binding,session):"registration-"+rc;
                }catch(Exception e){status="android-network";}
                final String result=status;
                activity.runOnUiThread(()->{
                    testing=false;if(g!=generation||activity.isFinishing())return;
                    switch(result){
                        case "accepted": showTest("Firebase принял пробную отправку. Проверь шторку Android: там должно появиться «Проверка push: уведомление получено».");break;
                        case "registration-401": showTest("Сессия истекла. Войди в «Штаб» заново.");break;
                        case "registration-503": case "config": showTest("Сервер пока не видит настройки Firebase.");break;
                        case "oauth": showTest("Сервер не смог войти в Firebase. Код: OAuth.");break;
                        case "permission": showTest("Firebase запретил серверу отправку. Код: права Firebase.");break;
                        case "sender": showTest("Сервер и приложение используют разные проекты Firebase. Код: Sender ID.");break;
                        case "unregistered": showTest("Firebase не узнаёт этот телефон. Отключи push и включи снова.");break;
                        case "wait": showTest("Пробная отправка уже была. Повтори через минуту.");break;
                        case "android-network": showTest("Телефон не смог связаться с сервером. Проверь интернет.");break;
                        case "device": showTest("Привязка телефона изменилась. Обнови «Штаб» и повтори.");break;
                        default: showTest("Пробная отправка не удалась. Код: "+result+".");break;
                    }
                });
            });
        });
    }
    private void showTest(String s){
        if(!activity.isFinishing()&&!activity.isDestroyed())new android.app.AlertDialog.Builder(activity)
            .setTitle("Проверка push").setMessage(s).setPositiveButton("Понятно",null).show();
    }
    private static String testSend(String token,String binding,String session)throws Exception{
        return request("POST",token,binding,session,true);
    }
    private static int send(String method,String token,String binding,String session)throws Exception{
        return Integer.parseInt(request(method,token,binding,session,false));
    }
    private static String request(String method,String token,String binding,String session,boolean diagnostic)throws Exception{
        if(session==null)return diagnostic?"http-401":"401";
        HttpURLConnection conn=(HttpURLConnection)new URL(ORIGIN+"/api/android-push").openConnection();
        try{
            conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(6000);conn.setReadTimeout(6000);
            conn.setRequestMethod(method);conn.setRequestProperty("Content-Type","application/json");
            conn.setRequestProperty("Origin",ORIGIN);conn.setRequestProperty("Cookie",session);
            byte[] data=new JSONObject().put("token",token).put("binding",binding).toString().getBytes(StandardCharsets.UTF_8);
            conn.setDoOutput(true);conn.setFixedLengthStreamingMode(data.length);
            try(java.io.OutputStream stream=conn.getOutputStream()){stream.write(data);}
            final int status=conn.getResponseCode();
            if(!diagnostic)return String.valueOf(status);
            java.io.InputStream result=status<400?conn.getInputStream():conn.getErrorStream();
            if(result==null)return "http-"+status;
            try(java.io.InputStream r=result){
                java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();
                byte[] buf=new byte[512];int n;
                while((n=r.read(buf))!=-1){if(out.size()+n>4096)return "http-"+status;out.write(buf,0,n);}
                String code=new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8)).optString("code");
                return code.matches("[a-z_]{1,25}")?code:"http-"+status;
            }catch(org.json.JSONException e){return "http-"+status;}
        }finally{conn.disconnect();}
    }
    private void toast(String text){Toast.makeText(activity,text,Toast.LENGTH_LONG).show();}
}
