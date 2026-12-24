package ru.rabochiyshtab.app;

import android.content.Intent;
import android.appwidget.AppWidgetManager;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.StrikethroughSpan;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.*;

public final class TodayWidgetRows extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent intent){
        final int id=intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,AppWidgetManager.INVALID_APPWIDGET_ID);
        return new RemoteViewsFactory(){
            private volatile JSONArray list=new JSONArray();
            private volatile String boundDay="",boundAuth="";
            public void onCreate(){onDataSetChanged();}
            public void onDataSetChanged(){
                boundAuth="";boundDay=TodayAgenda.today().toString();
                String auth=TodayWidget.identity(TodayWidget.cookie());
                list=TodayWidget.rows(TodayWidgetRows.this);
                if(auth.equals(TodayWidget.identity(TodayWidget.cookie())))boundAuth=auth;
            }
            public void onDestroy(){list=new JSONArray();}
            public int getCount(){return list.length();}
            public RemoteViews getViewAt(int index){
                // Consult current scope again, in case the user just logged out or switched accounts.
                if(boundAuth.isEmpty()||!boundAuth.equals(TodayWidget.identity(TodayWidget.cookie()))||
                   !boundDay.equals(TodayAgenda.today().toString()))return null;
                JSONObject x=list.optJSONObject(index);if(x==null)return null;
                RemoteViews v=new RemoteViews(getPackageName(),R.layout.widget_today_row);
                WidgetAppearance.Palette palette=WidgetAppearance.palette(WidgetAppearance.theme(TodayWidgetRows.this,id));
                String kind=x.optString("kind"),mark="✓";
                switch(kind){
                    case "lesson": mark="▦";break;
                    case "reminder": mark="◷";break;
                    case "purchase": mark="◇";break;
                }
                v.setTextViewText(R.id.widget_mark,mark);
                v.setTextColor(R.id.widget_mark,palette.mark(kind));
                v.setTextColor(R.id.widget_title,palette.text);
                v.setTextColor(R.id.widget_detail,palette.secondary);
                SpannableString title=new SpannableString(x.optString("title"));
                if(x.optBoolean("done"))title.setSpan(new StrikethroughSpan(),0,title.length(),Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                v.setTextViewText(R.id.widget_title,title);
                v.setTextViewText(R.id.widget_detail,x.optString("detail"));
                v.setOnClickFillInIntent(R.id.widget_row,new Intent()
                    .putExtra("widgetKind",kind).putExtra("widgetItem",x.optString("id"))
                    .putExtra("widgetInstance",x.optString("instance")));
                return v;
            }
            public RemoteViews getLoadingView(){return null;}
            public int getViewTypeCount(){return 1;}
            public long getItemId(int index){return index;}
            public boolean hasStableIds(){return false;}
        };
    }
}
