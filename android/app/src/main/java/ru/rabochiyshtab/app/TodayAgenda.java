package ru.rabochiyshtab.app;

import org.json.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

final class TodayAgenda {
    static final ZoneId ZONE=ZoneId.of("Europe/Moscow");
    static final Locale RU=Locale.forLanguageTag("ru-RU");
    static LocalDate today(){return LocalDate.now(ZONE);}
    static JSONArray array(JSONObject o,String key){
        JSONArray a=o==null?null:o.optJSONArray(key);return a==null?new JSONArray():a;
    }
    static boolean has(JSONArray a,String v){
        for(int i=0;i<a.length();i++)if(v.equals(a.optString(i)))return true;
        return false;
    }
    static LocalDate day(String d){try{return LocalDate.parse(d);}catch(RuntimeException e){return null;}}
    static boolean inTerm(JSONObject term,LocalDate d){
        if(term==null||d==null)return false;
        LocalDate start=day(term.optString("start")),end=day(term.optString("end"));
        return start!=null&&end!=null&&!d.isBefore(start)&&!d.isAfter(end);
    }
    static boolean lesson(JSONObject term,JSONObject s,LocalDate d){
        if(term==null||d==null)return false;
        LocalDate begin=day(term.optString("start")),end=day(term.optString("end")),from=day(s.optString("from"));
        if(begin==null||end==null||from==null||d.isBefore(begin)||d.isAfter(end)||d.isBefore(from))return false;
        String p=s.optString("repeat");
        if("once".equals(p))return d.equals(from);
        if(d.getDayOfWeek()!=from.getDayOfWeek())return false;
        long w=ChronoUnit.WEEKS.between(begin.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)),d);
        return "weekly".equals(p)||("odd".equals(p)&&w%2==0)||("even".equals(p)&&w%2==1);
    }
    static boolean repeats(JSONObject r,LocalDate d,boolean limited){
        LocalDate s=day(r.optString("start"));if(s==null||d==null||d.isBefore(s))return false;
        long index=0;
        switch(r.optString("kind")){
            case "custom": return d.equals(s)||d.equals(day(r.optString("next")));
            case "daily": index=ChronoUnit.DAYS.between(s,d);break;
            case "weekly":
                if(d.getDayOfWeek()!=s.getDayOfWeek())return false;
                index=ChronoUnit.WEEKS.between(s,d);break;
            case "yearly":
                if(d.getMonthValue()!=s.getMonthValue())return false;
                index=d.getYear()-s.getYear();
                if(d.getDayOfMonth()!=Math.min(s.getDayOfMonth(),d.lengthOfMonth()))return false;
                break;
            case "monthly":
                index=12L*(d.getYear()-s.getYear())+d.getMonthValue()-s.getMonthValue();
                if(d.getDayOfMonth()!=Math.min(s.getDayOfMonth(),d.lengthOfMonth()))return false;
                break;
            default:return false;
        }
        return !limited||index<r.optInt("count",Integer.MAX_VALUE);
    }
    static String clock(int m){return String.format(Locale.ROOT,"%02d:%02d",m/60,m%60);}
    static int minute(String s){try{LocalTime t=LocalTime.parse(s);return t.getHour()*60+t.getMinute();}catch(RuntimeException e){return -1;}}
    static String sender(JSONObject x,String key){
        String p=x.optString(key);return "andrey".equals(p)?"От Андрея":"marina".equals(p)?"От Марины":"";
    }
    static String join(String... parts){
        StringJoiner j=new StringJoiner(" · ");for(String p:parts)if(!p.isEmpty())j.add(p);return j.toString();
    }
    static void add(List<JSONObject> out,JSONObject x,String id,String instance,String kind,int start,int end,String label,String extra,boolean done) throws JSONException{
        String title=x.optString("title").trim();if(title.isEmpty())return;
        if(title.length()>180)title=title.substring(0,180);
        String time=start<0?"":(end>start?clock(start)+"–"+clock(end):clock(start));
        out.add(new JSONObject().put("id",id).put("instance",instance).put("kind",kind).put("title",title)
                .put("start",start).put("done",done).put("detail",join(time,label,extra,done?"Выполнено":"")));
    }
    static void lessonRow(List<JSONObject> out,JSONObject s,JSONObject e,String original) throws JSONException{
        JSONObject meta=e==null?s:e;
        String group=meta.optString("group",s.optString("group")),room=meta.optString("room",s.optString("room"));
        JSONObject title=new JSONObject().put("title",meta.optString("title",s.optString("title")));
        add(out,title,s.optString("id"),original,"lesson",meta.optInt("start",-1),meta.optInt("end",-1),"Пара",
            join(group,room.isEmpty()?"":"ауд. "+room),false);
    }
    static Set<String> instances(JSONObject states,String d,boolean task){
        Set<String> keys=new LinkedHashSet<>();keys.add(d);
        if(states!=null)for(Iterator<String> it=states.keys();it.hasNext();){
            String k=it.next();JSONObject x=states.optJSONObject(k);
            if(d.equals(task?(x==null?"":x.optString("movedTo")):states.optString(k)))keys.add(k);
        }
        return keys;
    }
    static void tasks(List<JSONObject> out,JSONArray items,LocalDate date) throws JSONException{
        String d=date.toString();
        for(int i=0;i<items.length();i++){
            JSONObject t=items.optJSONObject(i);if(t==null)continue;
            JSONObject p=t.optJSONObject("plan"),r=t.optJSONObject("repeat"),states=t.optJSONObject("occurrences");
            int base=p==null?-1:p.optInt("start",-1),duration=t.optInt("duration",0);
            String extra=sender(t,"from"),id=t.optString("id");
            if(r==null){
                boolean planned=p!=null&&d.equals(p.optString("date"));boolean done=t.optBoolean("done");
                if(planned)add(out,t,id,d,"task",base,base+duration,"Задача",extra,done);
                else if(!done&&d.equals(t.optString("due"))&&!d.equals(t.optString("hiddenDue")))
                    add(out,t,id,d,"deadline",-1,-1,"Дедлайн",extra,false);
                continue;
            }
            for(String k:instances(states,d,true)){
                JSONObject s=states==null?null:states.optJSONObject(k);
                if(!repeats(r,day(k),true)||(s!=null&&(!d.equals(s.optString("movedTo",k))||s.optBoolean("hidden"))))continue;
                int start=s!=null&&s.has("start")?s.optInt("start",-1):base;
                add(out,t,id,k,start<0?"allDay":"task",start,start+duration,"Задача",extra,s!=null&&s.optBoolean("done"));
            }
        }
    }
    static JSONArray create(JSONObject calendar,JSONArray personal,JSONArray inbox,JSONArray reminders,LocalDate date) throws JSONException {
        List<JSONObject> out=new ArrayList<>();String d=date.toString();
        JSONObject second=calendar.optJSONObject("secondTerm");
        JSONObject semester=second!=null&&inTerm(second.optJSONObject("term"),date)?second:calendar;
        JSONArray series=array(semester,"series"),exceptions=array(semester,"exceptions");
        JSONObject term=semester.optJSONObject("term");
        Map<String,JSONObject> byId=new HashMap<>();
        Set<String> removed=new HashSet<>();
        for(int i=0;i<series.length();i++){JSONObject s=series.optJSONObject(i);if(s!=null)byId.put(s.optString("id"),s);}
        for(int i=0;i<exceptions.length();i++){
            JSONObject e=exceptions.optJSONObject(i);if(e==null)continue;
            String k=e.optString("original"),id=e.optString("id");
            if(d.equals(k))removed.add(id);
            JSONObject s=byId.get(id);
            if("move".equals(e.optString("kind"))&&d.equals(e.optString("date"))&&s!=null&&lesson(term,s,day(k)))lessonRow(out,s,e,k);
        }
        for(int i=0;i<series.length();i++){
            JSONObject s=series.optJSONObject(i);
            if(s!=null&&!removed.contains(s.optString("id"))&&lesson(term,s,date))lessonRow(out,s,null,d);
        }
        tasks(out,personal,date);tasks(out,inbox,date);
        for(int i=0;i<reminders.length();i++){
            JSONObject a=reminders.optJSONObject(i);if(a==null)continue;
            JSONObject repeat=a.optJSONObject("repeat"),moves=a.optJSONObject("moves");
            for(String k:repeat==null?Collections.singleton(d):instances(moves,d,false)){
                if(repeat==null?!d.equals(a.optString("day")):
                    !repeats(repeat,day(k),true)||!d.equals(moves==null?k:moves.optString(k,k))||has(array(a,"skipped"),k))continue;
                add(out,a,a.optString("id"),k,"reminder",minute(a.optString("time")),-1,"Дело",sender(a,"receivedFrom"),has(array(a,"completed"),k));
            }
        }
        JSONArray purchases=array(calendar,"purchases");
        for(int i=0;i<purchases.length();i++){
            JSONObject p=purchases.optJSONObject(i);if(p==null||p.optBoolean("done"))continue;
            JSONObject plan=p.optJSONObject("plan");
            if(plan!=null&&d.equals(plan.optString("date")))
                add(out,p,p.optString("id"),d,"purchase",plan.optInt("start",-1),-1,"Покупка",sender(p,"receivedFrom"),false);
            else if(plan==null&&!date.isBefore(today()))
                add(out,p,p.optString("id"),d,"purchase",-1,-1,"Купить",sender(p,"receivedFrom"),false);
        }
        out.sort(Comparator.comparingInt(x->x.optInt("start")<0?1440:x.optInt("start")));
        JSONArray a=new JSONArray();for(JSONObject row:out)a.put(row);return a;
    }
}
