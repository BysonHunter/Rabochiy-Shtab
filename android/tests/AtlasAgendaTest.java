package ru.rabochiyshtab.app;
import java.time.*;
import org.json.*;

/** Synthetic parity check, no Android/Cloudflare connection. */
public final class AtlasAgendaTest {
  static JSONObject lesson(String id, LocalDate d, int start){
    return new JSONObject().put("id",id).put("title",id).put("group","2 курс").put("room","305").put("from",d.toString()).put("repeat","once").put("start",start).put("end",start+90);
  }
  static JSONObject term(LocalDate start,LocalDate end){return new JSONObject().put("start",start.toString()).put("end",end.toString());}
  static boolean has(JSONArray a,String id){for(int i=0;i<a.length();i++)if(id.equals(a.getJSONObject(i).optString("id")))return true;return false;}
  static void check(boolean ok,String label){if(!ok)throw new AssertionError(label);}
  public static void main(String[] args)throws Exception{
    LocalDate now=TodayAgenda.today(),first=now.minusDays(10),second=now;
    JSONObject c=new JSONObject().put("term",term(first,first.plusDays(2))).put("series",new JSONArray().put(lesson("first",first,480))).put("exceptions",new JSONArray());
    JSONObject two=new JSONObject().put("term",term(second,second.plusDays(10))).put("series",new JSONArray().put(lesson("second",second,600)).put(lesson("cancelled",second,800))).put("exceptions",new JSONArray().put(new JSONObject().put("id","cancelled").put("original",second.toString()).put("kind","cancel")));
    c.put("secondTerm",two).put("purchases",new JSONArray()
      .put(new JSONObject().put("id","loose").put("title","Купить кофе").put("done",false))
      .put(new JSONObject().put("id","done").put("title","Куплено").put("done",true))
      .put(new JSONObject().put("id","planned").put("title","Купить блокнот").put("done",false).put("plan",new JSONObject().put("date",now.toString()).put("start",1040))));
    JSONArray blank=new JSONArray(), rows=TodayAgenda.create(c,blank,blank,blank,now);
    check(has(rows,"second"),"second semester appears");check(!has(rows,"first"),"first term excluded in second");check(!has(rows,"cancelled"),"exception preserved");check(has(rows,"loose"),"unplanned purchase appears today");check(has(rows,"planned"),"planned appears today");check(!has(rows,"done"),"bought excluded");
    rows=TodayAgenda.create(c,blank,blank,blank,now.plusDays(1));check(has(rows,"loose"),"unplanned repeats forward");check(!has(rows,"planned"),"planned not repeated");
    rows=TodayAgenda.create(c,blank,blank,blank,first);check(has(rows,"first"),"first semester still works");check(!has(rows,"loose"),"unplanned not retroactive");
    System.out.println("10 Atlas agenda parity checks PASS");
  }
}
