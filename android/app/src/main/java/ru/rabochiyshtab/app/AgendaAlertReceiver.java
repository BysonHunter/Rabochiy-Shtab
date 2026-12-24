package ru.rabochiyshtab.app;

import android.app.AlarmManager;
import android.content.*;

public final class AgendaAlertReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c,Intent i){
        String action=i.getAction();
        if(AgendaAlerts.FIRE.equals(action)){
            AgendaAlerts.reschedule(c,true);
        }else if(Intent.ACTION_BOOT_COMPLETED.equals(action)||Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
                ||Intent.ACTION_TIME_CHANGED.equals(action)||AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED.equals(action)){
            AgendaAlerts.reschedule(c,false);TodayWidget.enqueue(c,Intent.ACTION_MY_PACKAGE_REPLACED.equals(action));
        }
    }
}
