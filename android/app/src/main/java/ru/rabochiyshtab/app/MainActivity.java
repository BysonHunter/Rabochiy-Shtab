package ru.rabochiyshtab.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.provider.ContactsContract;
import android.graphics.Color;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceError;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.PopupMenu;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST = "shtab.example.invalid";
    private static final String HOME = "https://" + HOST + "/";
    private static final int PICK_FILE=112, PICK_CONTACT=113;
    private String contactNonce;
    private int contactPage;
    private SharedPreferences prefs;
    private boolean dark, personalOwner, marinaSteampunk;
    private int marinaAppearanceSequence;
    private static final String[] THEMES={"Вермеер · светлая","Стимпанк · светлая","iOS 27","Ubuntu 26.10","Next Valley · Windows","Электронные чернила","OneNote","Атлас · Atlas"};
    private static final int[] THEME_IDS={0,2,4,5,6,7,8,9};
    static int migrateTheme(int value){
        switch(value){case 0:case 1:return 0;case 2:case 3:return 2;case 4:case 5:case 6:case 7:case 8:case 9:return value;default:return 2;}
    }
    private int themeIndex(){
        for(int i=0;i<THEME_IDS.length;i++) if(THEME_IDS[i]==personalTheme)return i;
        return 1;
    }
    private int personalTheme;
    private int pageGeneration, appearanceCheck;
    private WavingCatView mark;
    private LinearLayout root, top;
    private View divider;
    private int statusTint;
    private final Paint fill=new Paint();
    private TextView brand, menu, noticeBadge;
    private AtlasFlipClock atlasClock;
    private FrameLayout notices;
    private ImageView noticeIcon;
    private int noticeSequence, pageBackground, reloadTicket, refreshOriginGeneration, finishingReload;
    private boolean coveringReload;
    private boolean hydrated;
    private int shellLoading=-1;
    private static final java.util.concurrent.Executor COOKIE_DISK=java.util.concurrent.Executors.newSingleThreadExecutor();
    private static final long LAUNCH_TIMEOUT_MS=12000;
    private View reloadCover;
    private WebView web;
    private String shell, css, tab="today";
    private ValueCallback<Uri[]> pending;
    private String loadFailure;
    private boolean toolbarReady;
    private AndroidNotifications push;
    private boolean openIncoming;
    private Intent widgetJump;

    private static boolean sameOrigin(Uri u) {
        return u!=null && "https".equals(u.getScheme()) && HOST.equals(u.getHost())
            && u.getUserInfo()==null && (u.getPort()==-1 || u.getPort()==443)
            && (HOST.equals(u.getEncodedAuthority()) || (HOST+":443").equals(u.getEncodedAuthority()));
    }
    private static boolean sameOrigin(String u) {return u!=null && sameOrigin(Uri.parse(u));}

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        push=new AndroidNotifications(this);
        if(getIntent()!=null&&TodayWidget.OPEN.equals(getIntent().getAction())) widgetJump=getIntent();
        openIncoming=getIntent()!=null&&ShtabMessages.OPEN.equals(getIntent().getAction());
        prefs=getSharedPreferences("appearance",Context.MODE_PRIVATE);
        dark=prefs.getBoolean("dark",false);
        personalTheme=migrateTheme(prefs.getInt("personalTheme",2));
        if(saved!=null){
            String restored=saved.getString("tab","");
            if(restored.matches("today|calendar|purchases|notes|settings")) tab=restored;
        }
        try {
            css=asset("mobile.css")+"\n"+asset("steampunk.css")+"\n"+asset("notebook.css")+"\n"+asset("ios.css")+"\n"+asset("ubuntu.css")+"\n"+asset("redesigned-day.css")+"\n"+asset("reference-layout.css")+"\n"+asset("eink.css")+"\n"+asset("onenote-native.css")+"\n"+asset("atlas-native.css");
            shell=asset("mobile.js");
            root=new LinearLayout(this){
                @Override protected void onDraw(Canvas canvas){
                    super.onDraw(canvas);
                    fill.setColor(statusTint);
                    canvas.drawRect(0,0,getWidth(),getPaddingTop(),fill);
                }
            };
            root.setWillNotDraw(false);
            root.setOrientation(LinearLayout.VERTICAL);
            top=new LinearLayout(this);
            top.setGravity(Gravity.CENTER_VERTICAL);
            top.setPadding(dp(17),0,dp(6),0);
            mark=new WavingCatView(this,prefs);
            top.addView(mark,new LinearLayout.LayoutParams(dp(35),dp(35)));
            atlasClock=new AtlasFlipClock(this);
            atlasClock.setVisibility(View.GONE);
            LinearLayout.LayoutParams clockParams=new LinearLayout.LayoutParams(dp(66),dp(36));
            clockParams.setMargins(dp(4),0,0,0);top.addView(atlasClock,clockParams);
            divider=new View(this);
            LinearLayout.LayoutParams dividing=new LinearLayout.LayoutParams(dp(1),dp(26));
            dividing.setMargins(dp(12),0,dp(12),0);
            top.addView(divider,dividing);
            brand=label("Рабочий штаб",21);
            brand.setTypeface(Typeface.create("serif",Typeface.BOLD));
            brand.setSingleLine(true);
            brand.setEllipsize(android.text.TextUtils.TruncateAt.END);
            if(Build.VERSION.SDK_INT>=28)brand.setAccessibilityHeading(true);
            LinearLayout.LayoutParams text=new LinearLayout.LayoutParams(0,dp(48),1);
            top.addView(brand,text);
            notices=new FrameLayout(this){
                @Override public CharSequence getAccessibilityClassName(){return android.widget.Button.class.getName();}
            };
            notices.setContentDescription("Уведомления");
            notices.setFocusable(true);
            notices.setOnClickListener(v->showNotices());
            noticeIcon=new ImageView(this);
            noticeIcon.setImageResource(R.drawable.shtab_bell);
            noticeIcon.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
            notices.addView(noticeIcon,new FrameLayout.LayoutParams(dp(24),dp(24),Gravity.CENTER));
            noticeBadge=label("",10);
            noticeBadge.setGravity(Gravity.CENTER);
            noticeBadge.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
            noticeBadge.setPadding(dp(3),0,dp(3),0);
            noticeBadge.setMinWidth(dp(15));
            noticeBadge.setTextColor(Color.WHITE);
            GradientDrawable badge=new GradientDrawable();
            badge.setColor(color("#b04338"));
            badge.setCornerRadius(dp(8));
            noticeBadge.setBackground(badge);
            noticeBadge.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
            FrameLayout.LayoutParams badgeLayout=new FrameLayout.LayoutParams(-2,dp(15),Gravity.TOP|Gravity.END);
            badgeLayout.setMargins(0,dp(3),dp(1),0);
            notices.addView(noticeBadge,badgeLayout);
            setUnreadCount(-1);
            top.addView(notices,new LinearLayout.LayoutParams(dp(48),dp(48)));
            menu=label("⋮",23);
            menu.setContentDescription("Меню");
            menu.setGravity(Gravity.CENTER);
            menu.setOnClickListener(v->showMenu());
            top.addView(menu,new LinearLayout.LayoutParams(dp(48),dp(48)));
            root.addView(top,new LinearLayout.LayoutParams(-1,dp(57)));
            web=new WebView(this);
            configure();
            web.addOnLayoutChangeListener((v,l,t,r,b,ol,ot,or,ob)->updateEdgeGestureArea());
            FrameLayout frame=new FrameLayout(this);
            frame.addView(web,new FrameLayout.LayoutParams(-1,-1));
            reloadCover=new View(this);
            reloadCover.setClickable(true);
            reloadCover.setVisibility(View.GONE);
            reloadCover.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
            frame.addView(reloadCover,new FrameLayout.LayoutParams(-1,-1));
            root.addView(frame,new LinearLayout.LayoutParams(-1,0,1));
            if(Build.VERSION.SDK_INT>=30)getWindow().setDecorFitsSystemWindows(false);
            setContentView(root);
            if(Build.VERSION.SDK_INT>=30)root.setOnApplyWindowInsetsListener((v,insets)->{
                if(Build.VERSION.SDK_INT>=30){
                    android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                    android.graphics.Insets ime=insets.getInsets(WindowInsets.Type.ime());
                    v.setPadding(bars.left,bars.top,bars.right,Math.max(bars.bottom,ime.bottom));
                    return WindowInsets.CONSUMED;
                }
                v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
                return insets.consumeSystemWindowInsets();
            });
            root.requestApplyInsets();
            coverNextPage(true);
            load();
        } catch (RuntimeException | IOException e) {
            new AlertDialog.Builder(this).setTitle(R.string.app_name)
                .setMessage("Не удалось открыть встроенное окно. Проверь обновление Android System WebView или открой Штаб в браузере.")
                .setPositiveButton("Открыть в браузере",(d,w)->{openBrowser();finish();})
                .setNegativeButton("Закрыть",(d,w)->finish()).show();
        }
    }

    // Keep Android's Back gesture everywhere except at the visible middle-right handle.
    private void updateEdgeGestureArea(){
        if(Build.VERSION.SDK_INT<29||web==null)return;
        String u=web.getUrl();
        String path=u==null?null:Uri.parse(u).getPath();
        int w=web.getWidth(),h=web.getHeight();
        if(!toolbarReady||loadFailure!=null||!sameOrigin(u)||(!"/".equals(path)&&!"/index.html".equals(path))||w<=0||h<=0){
            web.setSystemGestureExclusionRects(Collections.emptyList());
            return;
        }
        int range=Math.min(dp(148),h/2);
        int start=(h-range)/2;
        web.setSystemGestureExclusionRects(Collections.singletonList(new Rect(Math.max(0,w-dp(26)),start,w,start+range)));
    }

    private void configure() {
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setUserAgentString(settings.getUserAgentString()+" ShtabShell/34");
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        if(Build.VERSION.SDK_INT>=33)settings.setAlgorithmicDarkeningAllowed(false);
        CookieManager cookies=CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r) {
                Uri target=r.getUrl();
                if(!sameOrigin(target))return true;
                String path=target.getPath();
                boolean picker="/__shtab_mobile/pick-contact".equals(path), dial="/__shtab_mobile/dial".equals(path);
                if(!picker&&!dial)return false;
                if(!r.isForMainFrame()||!r.hasGesture()||!appPage(w.getUrl())||!"GET".equals(r.getMethod()))return true;
                if(picker){
                    String nonce=target.getQueryParameter("nonce");
                    if(nonce!=null&&nonce.matches("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")&&contactNonce==null){
                        contactNonce=nonce;contactPage=pageGeneration;
                        Intent pick=new Intent(Intent.ACTION_PICK);
                        pick.setType(ContactsContract.CommonDataKinds.Phone.CONTENT_TYPE);
                        try{startActivityForResult(pick,PICK_CONTACT);}
                        catch(RuntimeException e){contactResult(null,null,true);}
                    }
                }else{
                    String number=target.getQueryParameter("number");
                    if(number!=null&&number.matches("[+]?[0-9]{5,15}")){
                        try{startActivity(new Intent(Intent.ACTION_DIAL,Uri.fromParts("tel",number,null)));}
                        catch(RuntimeException e){Toast.makeText(MainActivity.this,"Не удалось открыть приложение для звонка.",Toast.LENGTH_SHORT).show();}
                    }
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r) {
                Uri u=r.getUrl();
                String scheme=u.getScheme();
                if(("http".equals(scheme)||"https".equals(scheme))&&!sameOrigin(u))
                    return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
                if(sameOrigin(u)&&"/__shtab_mobile/compass.webp".equals(u.getPath())&&!r.isForMainFrame()){
                    try{return new WebResourceResponse("image/webp",null,getAssets().open("steampunk-compass.webp"));}
                    catch(IOException e){return null;}
                }
                if(sameOrigin(u)&&"/__shtab_mobile/notice-badge".equals(u.getPath())&&!r.isForMainFrame()&&"GET".equals(r.getMethod())){
                    try{
                        int g=Integer.parseInt(u.getQueryParameter("g"));
                        int seq=Integer.parseInt(u.getQueryParameter("s"));
                        int count=Integer.parseInt(u.getQueryParameter("n"));
                        if(seq>0&&count>=-1&&count<=100)
                            runOnUiThread(()->{
                                if(web==w&&!isDestroyed()&&g==pageGeneration&&appPage(w.getUrl())&&loadFailure==null&&seq>noticeSequence){
                                    noticeSequence=seq;setUnreadCount(count);
                                }
                            });
                    }catch(IllegalArgumentException ignored){}
                    return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
                }
                if(sameOrigin(u)&&"/__shtab_mobile/marina-appearance".equals(u.getPath())&&!r.isForMainFrame()&&"GET".equals(r.getMethod())){
                    try{
                        int g=Integer.parseInt(u.getQueryParameter("g"));
                        int seq=Integer.parseInt(u.getQueryParameter("s"));
                        String value=u.getQueryParameter("v");
                        if(seq>0&&("0".equals(value)||"1".equals(value)))runOnUiThread(()->{
                            if(web==w&&!isDestroyed()&&g==pageGeneration&&appPage(w.getUrl())&&loadFailure==null
                                &&seq>marinaAppearanceSequence&&!personalOwner){
                                marinaAppearanceSequence=seq;
                                boolean selected="1".equals(value);
                                if(selected!=marinaSteampunk){marinaSteampunk=selected;paint();}
                            }
                        });
                    }catch(IllegalArgumentException ignored){}
                    return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
                }
                if(sameOrigin(u)&&"/__shtab_mobile/agenda-updated".equals(u.getPath())&&!r.isForMainFrame()){
                    runOnUiThread(()->{if(appPage(web.getUrl()))TodayWidget.enqueue(MainActivity.this,true);});
                    return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
                }
                return null;
            }
            @Override public void onPageStarted(WebView w,String url,android.graphics.Bitmap icon) {
                loadFailure=null;
                toolbarReady=false;
                ++pageGeneration;++appearanceCheck;
                noticeSequence=0;
                marinaAppearanceSequence=0;
                marinaSteampunk=false;
                if(!coveringReload){coverNextPage(false);refreshOriginGeneration=pageGeneration-1;}
                setUnreadCount(-1);
                updateEdgeGestureArea();
                if(!sameOrigin(url)) w.stopLoading();
            }
            @Override public void onPageCommitVisible(WebView w,String url) {if(sameOrigin(url))mountCurrentPage();}
            @Override public void onPageFinished(WebView w,String url) {
                if(!sameOrigin(url)||!url.equals(w.getUrl())||loadFailure!=null)return;
                String path=Uri.parse(url).getPath();
                boolean auth="/login".equals(path)||"/setup".equals(path);
                if(auth){
                    w.clearHistory();TodayWidget.invalidate(MainActivity.this);AgendaAlerts.clear(MainActivity.this);
                    push.page(path);
                }
                COOKIE_DISK.execute(()->CookieManager.getInstance().flush());
                mountCurrentPage();
                final int generation=pageGeneration;
                // Keep widget, alarm and push work off the first-frame path.
                w.postDelayed(()->{
                    if(isDestroyed()||generation!=pageGeneration||!url.equals(w.getUrl()))return;
                    if(auth)return;
                    if(appPage(url)){TodayWidget.enqueue(MainActivity.this,false);AgendaAlerts.reschedule(MainActivity.this,false);}
                    push.page(path);
                },450);
            }
            @Override public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e) {
                if(r.isForMainFrame()){
                    loadFailure="Не удалось загрузить Штаб. Проверь интернет, затем выбери «Обновить» в меню.";
                    updateEdgeGestureArea();
                    recoverStartup();
                    setUnreadCount(-1);
                    Toast.makeText(MainActivity.this,loadFailure,Toast.LENGTH_LONG).show();
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> callback,FileChooserParams params) {
                if(!sameOrigin(w.getUrl())) return false;
                if(pending!=null)pending.onReceiveValue(null);
                pending=callback;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");
                try{startActivityForResult(i,PICK_FILE);}
                catch(RuntimeException e){pending.onReceiveValue(null);pending=null;}
                return true;
            }
        });
        web.setDownloadListener((url,ua,content,mime,size)->new AlertDialog.Builder(this)
            .setTitle("Скачивание файла")
            .setMessage("В браузере открой «Мои данные» и скачай копию. Возможно, потребуется войти в аккаунт.")
            .setPositiveButton("Открыть в браузере",(d,w)->openBrowser())
            .setNegativeButton("Отмена",null).show());
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==PICK_CONTACT){
            if(result!=RESULT_OK){contactResult(null,null,false);return;}
            Uri u=data==null?null:data.getData();
            if(u==null||!"content".equals(u.getScheme())||!ContactsContract.AUTHORITY.equals(u.getAuthority())){
                contactResult(null,null,true);return;
            }
            String[] cols={ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,ContactsContract.CommonDataKinds.Phone.NUMBER};
            try(Cursor c=getContentResolver().query(u,cols,null,null,null)){
                if(c!=null&&c.moveToFirst()){contactResult(c.getString(0),c.getString(1),false);return;}
            }catch(RuntimeException ignored){}
            contactResult(null,null,true);return;
        }
        if(request==PICK_FILE && pending!=null){
            Uri supplied=data==null?null:data.getData();
            ValueCallback<Uri[]> callback=pending;pending=null;
            callback.onReceiveValue(result==RESULT_OK && supplied!=null && "content".equals(supplied.getScheme())
                && sameOrigin(web.getUrl()) ? new Uri[]{supplied} : null);
        }
    }

    private static boolean appPage(String address){
        if(!sameOrigin(address))return false;
        String p=Uri.parse(address).getPath();
        return "/".equals(p)||"/index.html".equals(p);
    }
    private void contactResult(String name,String phone,boolean error){
        String nonce=contactNonce;contactNonce=null;
        if(nonce==null||contactPage!=pageGeneration||web==null||!appPage(web.getUrl()))return;
        final String origin=JSONObject.quote("https://"+HOST);
        String nm=JSONObject.quote(name==null?"":name.substring(0,Math.min(100,name.length())));
        String ph=JSONObject.quote(phone==null?"":phone.substring(0,Math.min(40,phone.length())));
        web.evaluateJavascript("(function(){if(location.origin!=="+origin+"||!['/','/index.html'].includes(location.pathname))return;"
            +"document.dispatchEvent(new CustomEvent('shtab-contact-picked',{detail:{nonce:"+JSONObject.quote(nonce)+",name:"+nm+",phone:"+ph+",error:"+error+"}}));})()",null);
    }

    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        if(intent!=null&&TodayWidget.OPEN.equals(intent.getAction())){widgetJump=intent;openWidgetItem();}
        if(intent!=null&&ShtabMessages.OPEN.equals(intent.getAction())){openIncoming=true;openNoticeList();}
    }
    @Override protected void onResume(){
        super.onResume();
        if(hydrated&&toolbarReady){
            if(push!=null)push.resume();
            AgendaAlerts.reschedule(this,false);
            TodayWidget.enqueue(this,false);
        }
    }
    @Override protected void onPause(){
        super.onPause();
        TodayWidget.enqueue(this,false);
    }
    private void openWidgetItem(){
        if(widgetJump==null||web==null||!toolbarReady||!appPage(web.getUrl()))return;
        Intent launch=widgetJump;widgetJump=null;
        String id=launch.getStringExtra("widgetItem"),kind=launch.getStringExtra("widgetKind"),instance=launch.getStringExtra("widgetInstance");
        if(id==null||!id.matches("[A-Za-z0-9_-]{1,120}"))id="";
        if(kind==null||!kind.matches("lesson|task|deadline|allDay|reminder|purchase"))kind="";
        if(instance==null||!instance.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))instance="";
        tab="purchase".equals(kind)?"purchases":"today";
        web.evaluateJavascript("if(location.origin==="+JSONObject.quote("https://"+HOST)+
            "&&['/','/index.html'].includes(location.pathname))window.__shtabMobile?.openWidget?.("+
            JSONObject.quote(kind)+","+JSONObject.quote(id)+","+JSONObject.quote(instance)+");",null);
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
        super.onRequestPermissionsResult(request,permissions,results);
        if(request==AndroidNotifications.REQUEST&&push!=null)push.permission();
        if(request==AgendaAlerts.REQUEST)AgendaAlerts.permission(this);
    }
    private void openNoticeList(){
        if(!openIncoming||web==null||!sameOrigin(web.getUrl()))return;
        String path=Uri.parse(web.getUrl()).getPath();
        if(!"/".equals(path)&&!"/index.html".equals(path))return;
        openIncoming=false;
        web.evaluateJavascript("(function(){if(location.origin!="+JSONObject.quote("https://"+HOST)+")return;"
            +"let n=0;const t=setInterval(()=>{const b=document.getElementById('inlineNotices');"
            +"if(b&&!b.hidden){clearInterval(t);b.click();}else if(++n>=24)clearInterval(t);},250);})()",null);
    }

    private void setUnreadCount(int count){
        notices.setVisibility(count<0?View.GONE:View.VISIBLE);
        noticeBadge.setVisibility(count>0?View.VISIBLE:View.GONE);
        noticeBadge.setText(count>99?"99+":String.valueOf(count));
        notices.setContentDescription(count>0?
            "Уведомления, непрочитанных: "+(count>99?"больше 99":String.valueOf(count)):"Уведомления");
    }
    private void showNotices(){
        if(web==null||!toolbarReady||coveringReload||loadFailure!=null||!appPage(web.getUrl()))return;
        web.evaluateJavascript("(function(){if(location.origin!=="+JSONObject.quote("https://"+HOST)+")return;"
            +"const b=document.getElementById('inlineNotices');if(b&&!b.hidden)b.click();})()",null);
    }

    private void mountCurrentPage(){
        if(shellLoading==pageGeneration||toolbarReady)return;
        applyShell();
    }
    private void applyShell(){
        if(web==null||!sameOrigin(web.getUrl())||loadFailure!=null)return;
        final int generation=pageGeneration;
        final boolean initial=!toolbarReady;
        if(initial)shellLoading=generation;
        web.evaluateJavascript("(function(){if(location.origin!="+JSONObject.quote("https://"+HOST)+")return 'pending';"
            +"window.__shtabBoot={css:"+JSONObject.quote(css)+",dark:"+dark+",personalTheme:"+personalTheme+",generation:"+generation+",tab:"+JSONObject.quote(tab)+"};"
            +shell+"\n})()", result->{
                if(isDestroyed()||generation!=pageGeneration)return;
                if(!initial){updateEdgeGestureArea();return;}
                shellLoading=-1;
                if(loadFailure!=null)return;
                if("\"pending\"".equals(result)){
                    web.postDelayed(()->{if(!isDestroyed()&&generation==pageGeneration&&!toolbarReady)mountCurrentPage();},45);
                    return;
                }
                toolbarReady=true;
                if("\"personal\"".equals(result)||"\"classic\"".equals(result)){
                    personalOwner="\"personal\"".equals(result);
                    paint();
                    finishRefreshOnFrame(generation);
                }else if(!appPage(web.getUrl())||"\"nonboard\"".equals(result)){
                    personalOwner=false;
                    paint();
                    finishRefreshOnFrame(generation);
                }else{
                    // Older server HTML: wait for the existing personalization signal.
                    checkAppearance();
                }
                updateEdgeGestureArea();
                if(!"\"nonboard\"".equals(result)){openWidgetItem();openNoticeList();}
            });
    }
    private static String personalAppearanceScript(){
        return "location.origin==="+JSONObject.quote("https://"+HOST)
            +"&&document.documentElement.hasAttribute('data-shtab-personal-owner')";
    }
    private void toggleAppearance(){
        if(web==null||!sameOrigin(web.getUrl())){toggleTheme(false);return;}
        int generation=pageGeneration;
        web.evaluateJavascript("(function(){if(location.origin!=="+JSONObject.quote("https://"+HOST)+")return 0;"
            +"if(document.documentElement.hasAttribute('data-shtab-personal-owner'))return 1;"
            +"const b=document.getElementById('marinaSteamToggle');return b&&!b.hidden?2:0;})()", result->{
            if(isDestroyed()||generation!=pageGeneration)return;
            if("2".equals(result))showMarinaThemes(generation);
            else toggleTheme("1".equals(result));
        });
    }
    private void showMarinaThemes(int generation){
        final String[] choices={"Светлая","Тёмная","Светлый стимпанк"};
        new AlertDialog.Builder(this).setTitle("Оформление Штаба")
            .setSingleChoiceItems(choices,marinaSteampunk?2:dark?1:0,(dialog,selected)->{
                dialog.dismiss();
                if(isDestroyed()||generation!=pageGeneration||!appPage(web.getUrl()))return;
                final boolean wantSteam=selected==2;
                web.evaluateJavascript("(function(){if(location.origin!=="+JSONObject.quote("https://"+HOST)+")return false;"
                    +"const r=document.documentElement,b=document.getElementById('marinaSteamToggle');"
                    +"if(!b||b.hidden||r.hasAttribute('data-shtab-personal-owner'))return false;"
                    +"const on=()=>r.hasAttribute('data-shtab-marina-steam');"
                    +"if(on()!=="+wantSteam+")b.click();return on()==="+wantSteam+";})()", result->{
                    if(isDestroyed()||generation!=pageGeneration||!appPage(web.getUrl())||!"true".equals(result))return;
                    marinaSteampunk=wantSteam;
                    if(!wantSteam){dark=selected==1;prefs.edit().putBoolean("dark",dark).apply();}
                    paint();applyShell();
                });
            }).setNegativeButton("Отмена",null).show();
    }
    private void toggleTheme(boolean mine){
        if(!mine){
            personalOwner=false;
            dark=!dark;prefs.edit().putBoolean("dark",dark).apply();
            paint();applyShell();return;
        }
        personalOwner=true;
        paint();
        final int generation=pageGeneration;
        new AlertDialog.Builder(this).setTitle("Оформление Штаба")
            .setSingleChoiceItems(THEMES,themeIndex(),(dialog,selected)->{
                dialog.dismiss();
                if(isDestroyed()||generation!=pageGeneration||!personalOwner)return;
                personalTheme=THEME_IDS[selected];
                prefs.edit().putInt("personalTheme",personalTheme).apply();
                paint();applyShell();
            }).setNegativeButton("Отмена",null).show();
    }
    private void checkAppearance(){
        checkAppearance(++appearanceCheck,pageGeneration,24);
    }
    private void checkAppearance(int check,int generation,int remaining){
        if(web==null||isDestroyed()||check!=appearanceCheck||generation!=pageGeneration||!sameOrigin(web.getUrl()))return;
        String path=Uri.parse(web.getUrl()).getPath();
        if(!"/".equals(path)&&!"/index.html".equals(path))return;
        web.evaluateJavascript(personalAppearanceScript(),result->{
            if(isDestroyed()||check!=appearanceCheck||generation!=pageGeneration)return;
            boolean selected="true".equals(result);
            if(selected||remaining<=0){
                personalOwner=selected;paint();
                finishRefreshOnFrame(generation);
            }else web.postDelayed(()->checkAppearance(check,generation,remaining-1),80);
        });
    }
    private void changeTab(String next){
        tab=next;
        applyShell();
        web.evaluateJavascript("if(location.origin==="+JSONObject.quote("https://"+HOST)
            +"&&window.__shtabMobile)window.__shtabMobile.show("+JSONObject.quote(next)+")",null);
    }
    private void showMenu(){
        PopupMenu p=new PopupMenu(this,menu);
        p.getMenu().add("Сегодня").setOnMenuItemClickListener(i->{changeTab("today");return true;});
        p.getMenu().add("Тема оформления").setOnMenuItemClickListener(i->{if(!coveringReload)toggleAppearance();return true;});
        if(push.available())p.getMenu().add(push.enabled()?"Отключить push":"Включить push").setOnMenuItemClickListener(i->{push.toggle();return true;});
        if(push.available())p.getMenu().add("Настройки уведомлений Android").setOnMenuItemClickListener(i->{push.settings();return true;});
        if(push.available())p.getMenu().add("Проверить push").setOnMenuItemClickListener(i->{push.test();return true;});
        p.getMenu().add("Напоминания о событиях").setOnMenuItemClickListener(i->{AgendaAlerts.menu(this);return true;});
        p.getMenu().add("Настройки и данные").setOnMenuItemClickListener(i->{changeTab("settings");return true;});
        p.getMenu().add("Обновить").setOnMenuItemClickListener(i->{refreshToday();return true;});
        p.getMenu().add("Открыть в браузере").setOnMenuItemClickListener(i->{openBrowser();return true;});
        p.show();
    }
    private void refreshToday(){
        // Tab is native state and would otherwise outlive the WebView document.
        if(coveringReload)return;
        tab="today";
        coverNextPage(false);
        if(sameOrigin(web.getUrl())&&loadFailure==null)web.reload();
        else load();
    }
    private void coverNextPage(boolean cold){
        coveringReload=true;finishingReload=-1;refreshOriginGeneration=pageGeneration;
        final int ticket=++reloadTicket;
        if(cold){
            int neutral=color("#edf1f6");
            statusTint=neutral;pageBackground=neutral;
            root.setBackgroundColor(neutral);web.setBackgroundColor(neutral);
            top.setVisibility(View.INVISIBLE);
        }
        reloadCover.setBackgroundColor(pageBackground);
        reloadCover.setVisibility(View.VISIBLE);
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        reloadCover.postDelayed(()->{if(ticket==reloadTicket&&coveringReload)recoverStartup();},LAUNCH_TIMEOUT_MS);
    }
    private void endRefresh(int ticket){
        if(isDestroyed()||!coveringReload||ticket!=reloadTicket)return;
        coveringReload=false;
        hydrated=toolbarReady;
        top.setVisibility(View.VISIBLE);
        reloadCover.setVisibility(View.GONE);
        web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
    }
    private void recoverStartup(){
        if(isDestroyed())return;
        if(top.getVisibility()!=View.VISIBLE)paint();
        if(!toolbarReady&&loadFailure==null){
            loadFailure="Штаб не успел загрузиться. В меню можно выбрать «Обновить».";
            Toast.makeText(this,loadFailure,Toast.LENGTH_LONG).show();
        }
        endRefresh(reloadTicket);
    }
    private void finishRefreshOnFrame(final int generation){
        if(!coveringReload||generation==refreshOriginGeneration||generation==finishingReload)return;
        finishingReload=generation;
        final int ticket=reloadTicket;
        web.postVisualStateCallback(ticket,new WebView.VisualStateCallback(){
            @Override public void onComplete(long id){
                if(generation==pageGeneration)endRefresh(ticket);
            }
        });
    }
    private void load(){web.loadUrl(HOME);}
    private void openBrowser(){
        try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(HOME)).addCategory(Intent.CATEGORY_BROWSABLE));}
        catch(RuntimeException e){Toast.makeText(this,"Не найден браузер",Toast.LENGTH_SHORT).show();}
    }
    @Override public void onBackPressed(){
        if(web!=null&&toolbarReady&&sameOrigin(web.getUrl())){
            web.evaluateJavascript("location.origin==="+JSONObject.quote("https://"+HOST)
                +"&&window.__shtabMobile&&window.__shtabMobile.back()",result->{
                    if(!"true".equals(result)){if(web.canGoBack())web.goBack();else super.onBackPressed();}
                });
        }else if(web!=null&&web.canGoBack())web.goBack();else super.onBackPressed();
    }
    @Override protected void onSaveInstanceState(Bundle saved){
        saved.putString("tab",tab);
        super.onSaveInstanceState(saved);
    }
    @Override protected void onDestroy(){
        if(pending!=null){pending.onReceiveValue(null);pending=null;}
        if(web!=null){
            if(web.getParent() instanceof android.view.ViewGroup)((android.view.ViewGroup)web.getParent()).removeView(web);
            web.stopLoading();web.destroy();
        }
        super.onDestroy();
    }
    private TextView label(String name,int size){
        TextView t=new TextView(this);t.setText(name);t.setTextSize(size);t.setGravity(Gravity.CENTER_VERTICAL);return t;
    }
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private int color(String c){return Color.parseColor(c);}
    private void paint(){
        boolean atlas=personalOwner&&personalTheme==9;
        boolean ink=personalOwner&&personalTheme==7;
        boolean oneNote=personalOwner&&personalTheme==8;
        boolean ios=personalOwner&&personalTheme==4;
        boolean valley=personalOwner&&personalTheme==6;
        boolean ubuntu=personalOwner&&personalTheme==5;
        boolean steampunk=personalOwner?personalTheme==2:marinaSteampunk;
        boolean activeDark=personalOwner?(ubuntu||valley):!marinaSteampunk&&dark;
        int bg=color(atlas?"#f8f2e8":oneNote?"#faf6fa":ink?"#f7f6f1":valley?"#050d2e":ubuntu?"#281626":ios?"#e8f2ff":steampunk?(activeDark?"#101e2b":"#f6efe3"):(activeDark?"#151c2a":"#f8f2e9"));
        int bar=color(atlas?"#102438":oneNote?"#f1e4f6":ink?"#f7f6f1":valley?"#091635":ubuntu?"#24141f":ios?"#edf6ff":steampunk?(activeDark?"#162836":"#f4e8d4"):(activeDark?"#101b2d":"#102545"));
        int text=color(atlas?"#fff5e0":oneNote?"#352043":ink?"#171714":valley?"#f1f7ff":ubuntu?"#fff1f4":ios?"#14264b":steampunk&&!activeDark?"#19334a":"#fcf6eb");
        statusTint=bar;pageBackground=bg;
        root.setBackgroundColor(bg);top.setBackgroundColor(bar);web.setBackgroundColor(bg);
        divider.setBackgroundColor(color(oneNote?"#cdb7d7":ink?"#99988f":ubuntu?"#664155":ios?"#c6d9f4":steampunk?"#b89558":activeDark?"#7a8399":"#a2adbd"));
        brand.setTypeface(Typeface.create(oneNote||ios||valley||ubuntu||steampunk?"sans-serif-medium":"serif",Typeface.BOLD));
        mark.setLayerType(ink?View.LAYER_TYPE_HARDWARE:View.LAYER_TYPE_NONE,ink?monochromePaint():null);
        if(steampunk){
            GradientDrawable medallion=new GradientDrawable();
            medallion.setShape(GradientDrawable.OVAL);
            medallion.setColor(color("#183648"));
            medallion.setStroke(dp(1),color("#bf9a58"));
            mark.setBackground(medallion);
        }else mark.setBackground(null);
        atlasClock.setVisibility(atlas?View.VISIBLE:View.GONE);
        divider.setVisibility(atlas?View.GONE:View.VISIBLE);
        brand.setGravity(atlas?Gravity.CENTER:Gravity.CENTER_VERTICAL);
        if(atlas)brand.setAutoSizeTextTypeUniformWithConfiguration(11,17,1,android.util.TypedValue.COMPLEX_UNIT_SP);
        else{brand.setAutoSizeTextTypeWithDefaults(TextView.AUTO_SIZE_TEXT_TYPE_NONE);brand.setTextSize(21);}
        top.setPadding(dp(atlas?8:17),0,dp(6),0);
        brand.setText(atlas?"План дня":ink?"Штаб":"Рабочий штаб");
        brand.setTextColor(text);menu.setTextColor(text);
        noticeIcon.setColorFilter(color(oneNote?"#5b3471":ink?"#171714":valley?"#a4d5ff":ubuntu?"#ffab86":ios?"#165ec8":steampunk&&!activeDark?"#694915":"#ecc78b"));
        android.util.TypedValue selectable=new android.util.TypedValue();
        int ripple=getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless,selectable,true)?selectable.resourceId:0;
        if(ios||valley){
            GradientDrawable header=new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                valley?new int[]{color("#0a1535"),color("#102447"),color("#142d62")}:new int[]{color("#f6faff"),color("#ddecff"),color("#edf6ff")});
            if(!valley)header.setCornerRadii(new float[]{0,0,0,0,dp(19),dp(19),dp(19),dp(19)});
            header.setStroke(dp(1),valley?color("#385a8a"):Color.WHITE);
            top.setBackground(header);
            divider.setBackgroundColor(Color.TRANSPARENT);
            notices.setBackground(toolbarButton(valley));
            menu.setBackground(toolbarButton(valley));
        }else{
            notices.setBackgroundResource(ripple);
            menu.setBackgroundResource(0);
        }
        getWindow().setStatusBarColor(bar);getWindow().setNavigationBarColor(bg);
        if(Build.VERSION.SDK_INT>=29){
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        }
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController c=getWindow().getInsetsController();
            if(c!=null){int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(activeDark?0:WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS|((oneNote||ink||ios||valley||steampunk)?WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS:0),mask);}
        }else getWindow().getDecorView().setSystemUiVisibility(activeDark?0:View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR|((oneNote||ink||ios||valley||steampunk)?View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR:0));
    }
    private android.graphics.Paint monochromePaint(){
        android.graphics.ColorMatrix matrix=new android.graphics.ColorMatrix();
        matrix.setSaturation(0);
        android.graphics.Paint paint=new android.graphics.Paint();
        paint.setColorFilter(new android.graphics.ColorMatrixColorFilter(matrix));
        return paint;
    }
    private android.graphics.drawable.Drawable toolbarButton(boolean sapphire){
        GradientDrawable disk=new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            sapphire?new int[]{color("#1a355c"),color("#0c1a3b")}:new int[]{color("#fbfdff"),color("#dceafd")});
        disk.setShape(GradientDrawable.OVAL);
        disk.setStroke(dp(1),sapphire?color("#406396"):Color.WHITE);
        return new android.graphics.drawable.RippleDrawable(
            android.content.res.ColorStateList.valueOf(color("#223a69a6")),
            new android.graphics.drawable.InsetDrawable(disk,dp(4)),null);
    }
    private String asset(String name)throws IOException{
        try(InputStream in=getAssets().open(name);ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int count;
            while((count=in.read(buf))!=-1)out.write(buf,0,count);
            return new String(out.toByteArray(),StandardCharsets.UTF_8);
        }
    }
}
