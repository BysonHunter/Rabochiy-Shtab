package ru.rabochiyshtab.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

public final class ShtabMessages extends FirebaseMessagingService {
    static final String CHANNEL="shtab_incoming";
    static final String OPEN="ru.rabochiyshtab.app.OPEN_NOTICES";
    static NotificationManager channel(Context c) {
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel ch=new NotificationChannel(CHANNEL,"Уведомления Штаба",NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Полученные задачи, дела и покупки");
        ch.setShowBadge(true);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        nm.createNotificationChannel(ch);
        return nm;
    }
    @Override public void onMessageReceived(RemoteMessage data) {
        android.content.SharedPreferences prefs=getSharedPreferences("android_notifications",MODE_PRIVATE);
        String binding=prefs.getString("binding","");
        String kind=data.getData().get("kind");
        boolean test="shtab_test".equals(kind);
        if(!prefs.getBoolean("enabled",false)||binding.isEmpty()||!binding.equals(data.getData().get("binding"))
            ||(!test&&!"shtab_notice".equals(kind)))return;
        if(!test)TodayWidget.enqueue(this,false);
        NotificationManager nm=channel(this);
        if(!nm.areNotificationsEnabled())return;
        Intent launch=new Intent(this,MainActivity.class).setAction(OPEN)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent open=PendingIntent.getActivity(this,7,launch,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n=new Notification.Builder(this,CHANNEL)
            .setSmallIcon(R.drawable.icon_calendar_mono).setContentTitle("Рабочий штаб")
            .setContentText(test?"Проверка push: уведомление получено":"Новое уведомление в Штабе").setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(open).setAutoCancel(true).build();
        String event=data.getData().get("event");
        if(!test&&event!=null&&event.matches("[0-9a-f-]{36}"))nm.notify(event,1007,n);
        else nm.notify(test?1008:1007,n);
    }
}
