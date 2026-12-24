package ru.rabochiyshtab.app;

import org.json.*;
import java.util.*;

final class AgendaAlertPlan {
    static final int[] LEADS={5,10,15,30,60};
    static int lead(int l){for(int n:LEADS)if(n==l)return n;return 15;}
    static final class Slot {
        final long at; final List<JSONObject> items;
        Slot(long at,List<JSONObject> items){this.at=at;this.items=items;}
        long alarm(int lead){return at-AgendaAlertPlan.lead(lead)*60_000L;}
    }
    static void append(JSONArray list,JSONArray rows,java.time.LocalDate date,long now,boolean notifyDeals) throws JSONException{
        for(int i=0;i<rows.length();i++){
            JSONObject row=rows.getJSONObject(i);
            String kind=row.getString("kind");
            if(!notifyDeals&&"reminder".equals(kind))continue;
            int m=row.getInt("start");
            if(m<0||m>=1440||row.getBoolean("done")||(!"lesson".equals(kind)&&!"task".equals(kind)&&!"reminder".equals(kind)))continue;
            long time=date.atStartOfDay(TodayAgenda.ZONE).plusMinutes(m).toInstant().toEpochMilli();
            if(time<=now)continue;
            String id=kind+"|"+row.getString("id")+"|"+row.getString("instance")+"|"+time;
            list.put(new JSONObject().put("key",id).put("at",time).put("title",row.getString("title")).put("kind",kind));
        }
    }
    static Slot next(JSONArray list,JSONObject sent,long now){
        long at=Long.MAX_VALUE;
        List<JSONObject> items=new ArrayList<>();
        Set<String> keys=new HashSet<>();
        for(int i=0;i<list.length();i++){
            JSONObject x=list.optJSONObject(i);if(x==null)continue;
            long time=x.optLong("at",0);String key=x.optString("key");
            if(time<=now||time>at||key.isEmpty()||sent.has(key))continue;
            if(time<at){at=time;items.clear();keys.clear();}
            if(keys.add(key))items.add(x);
        }
        return items.isEmpty()?null:new Slot(at,items);
    }
}
