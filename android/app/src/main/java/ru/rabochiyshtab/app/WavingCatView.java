package ru.rabochiyshtab.app;

import android.animation.ValueAnimator;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.ContentObserver;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.View;
import android.view.animation.LinearInterpolator;

/** The native toolbar emblem. The launcher icon stays unchanged. */
final class WavingCatView extends View {
    private static final String PAUSE_KEY = "catWavePaused";
    private final Bitmap cat;
    private final RectF artwork = new RectF(0, 0, 128, 128);
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final Path body = new Path(), paw = new Path();
    private final ValueAnimator wave = ValueAnimator.ofFloat(0f, 1f);
    private final SharedPreferences prefs;
    private boolean attached, visible, paused, observing;
    private float phase;
    private final ContentObserver systemMotionObserver = new ContentObserver(new Handler(Looper.getMainLooper())) {
        @Override public void onChange(boolean selfChange) { syncMotion(); }
    };

    WavingCatView(Context context, SharedPreferences prefs) {
        super(context);
        this.prefs = prefs;
        paused = prefs.getBoolean(PAUSE_KEY, false);
        cat = BitmapFactory.decodeResource(getResources(), R.drawable.icon_cat_header);
        body.moveTo(0, 0); body.lineTo(93, 0); body.lineTo(93, 35);
        body.lineTo(94, 39); body.lineTo(94, 42); body.lineTo(93, 47);
        body.lineTo(93, 51); body.lineTo(92, 56); body.lineTo(91, 61);
        body.quadTo(91, 66, 88, 71); body.quadTo(85, 76, 90, 81);
        body.lineTo(128, 81); body.lineTo(128, 128); body.lineTo(0, 128); body.close();
        paw.moveTo(94, 34); paw.lineTo(128, 34); paw.lineTo(128, 78);
        paw.lineTo(102, 81); paw.quadTo(97, 84, 90, 81);
        paw.quadTo(85, 77, 87.5f, 71); paw.quadTo(90, 66, 90, 61);
        paw.lineTo(91, 56); paw.lineTo(92, 51); paw.lineTo(92, 47); paw.lineTo(93, 42); paw.close();

        wave.setDuration(2_000);
        wave.setRepeatCount(ValueAnimator.INFINITE);
        wave.setInterpolator(new LinearInterpolator());
        wave.addUpdateListener(a -> {
            phase = .5f - .5f * (float) Math.cos(2d * Math.PI * (Float) a.getAnimatedValue());
            invalidate();
        });
        setOnClickListener(v -> {
            if (!ValueAnimator.areAnimatorsEnabled()) return;
            paused = !paused;
            prefs.edit().putBoolean(PAUSE_KEY, paused).apply();
            syncMotion();
        });
        refreshAccessibility();
    }

    private void refreshAccessibility() {
        boolean enabled = ValueAnimator.areAnimatorsEnabled();
        setClickable(enabled);
        setFocusable(enabled);
        setImportantForAccessibility(enabled
            ? IMPORTANT_FOR_ACCESSIBILITY_YES : IMPORTANT_FOR_ACCESSIBILITY_NO);
        setContentDescription(!enabled ? null : paused
            ? "Возобновить взмах лапки" : "Остановить взмах лапки");
    }

    private void syncMotion() {
        refreshAccessibility();
        if (attached && visible && !paused && ValueAnimator.areAnimatorsEnabled()) {
            if (!wave.isStarted()) wave.start();
        } else {
            if (wave.isStarted()) wave.cancel();
            phase = 0f;
            invalidate();
        }
    }

    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        attached = true;
        visible = isShown() && getWindowVisibility() == VISIBLE;
        try {
            getContext().getContentResolver().registerContentObserver(
                Settings.Global.getUriFor(Settings.Global.ANIMATOR_DURATION_SCALE),
                false, systemMotionObserver);
            observing = true;
        } catch (SecurityException ignored) {
            // Foreground/visibility changes still recheck the system preference.
        }
        syncMotion();
    }

    @Override public void onVisibilityAggregated(boolean isVisible) {
        super.onVisibilityAggregated(isVisible);
        visible = isVisible;
        if (attached) syncMotion();
    }

    @Override protected void onDetachedFromWindow() {
        attached = false;
        if (observing) {
            getContext().getContentResolver().unregisterContentObserver(systemMotionObserver);
            observing = false;
        }
        syncMotion();
        super.onDetachedFromWindow();
    }

    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        if (cat == null) return;
        float size = Math.min(getWidth(), getHeight());
        if (size <= 0) return;
        canvas.save();
        canvas.translate((getWidth() - size) / 2f, (getHeight() - size) / 2f);
        canvas.scale(size / 128f, size / 128f);
        if (phase <= 0.001f) {
            drawCat(canvas);
        } else {
            canvas.save();
            canvas.scale(1f, 1f - .57f * phase, 93f, 75f);
            canvas.clipRect(0, 54, 128, 128);
            canvas.clipPath(paw);
            drawCat(canvas);
            canvas.restore();

            canvas.save();
            canvas.translate(0, 10f * phase);
            canvas.clipRect(0, 0, 128, 59);
            canvas.clipPath(paw);
            drawCat(canvas);
            canvas.restore();

            canvas.save();
            canvas.clipPath(body);
            drawCat(canvas);
            canvas.restore();
        }
        canvas.restore();
    }

    private void drawCat(Canvas canvas) {
        canvas.drawBitmap(cat, null, artwork, paint);
    }
}
