package io.github.xclear0.maxfieldoverlay;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.IOException;
import java.lang.ref.WeakReference;

public final class SharedPlanActivity extends Activity {
    private SharedPlanImport.Job job;
    private SharedPlanImport.Preview preview;
    private TextView fileName;
    private TextView status;
    private Button importButton;

    @Override
    protected void attachBaseContext(Context base) {
        super.attachBaseContext(AppLanguage.localizedContext(base));
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setTitle(R.string.shared_plan_title);
        setContentView(buildContent());
        if (getLastNonConfigurationInstance() instanceof SharedPlanImport.Job retained) {
            job = retained;
        } else {
            Intent intent = getIntent();
            boolean txtOnly = Intent.ACTION_VIEW.equals(intent.getAction());
            Uri uri = SharedPlanImport.document(this, intent);
            if (uri == null) {
                status.setText(SharedPlanImport.fileRequiredMessage(txtOnly));
                return;
            }
            job = SharedPlanImport.read(this, uri, txtOnly);
        }
        WeakReference<SharedPlanActivity> activity = new WeakReference<>(this);
        job.result().thenAccept(result -> {
            SharedPlanActivity target = activity.get();
            if (target != null) target.runOnUiThread(() -> {
                if (!target.isFinishing() && !target.isDestroyed()) target.showPreview(result);
            });
        });
    }

    @Override
    public Object onRetainNonConfigurationInstance() {
        return job;
    }

    @Override
    protected void onStart() {
        super.onStart();
        OverlayService.setOverlayPageVisible(true);
    }

    @Override
    protected void onStop() {
        OverlayService.setOverlayPageVisible(false);
        super.onStop();
    }

    private View buildContent() {
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        int padding = Ui.dp(this, 20);
        page.setPadding(padding, padding, padding, padding);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            page.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets safe = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(padding + safe.left, padding + safe.top,
                        padding + safe.right, padding + safe.bottom);
                return insets;
            });
        }

        TextView title = Ui.text(this, getString(R.string.shared_plan_title), 24, Ui.PRIMARY);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) title.setAccessibilityHeading(true);
        add(page, title, 0);
        fileName = Ui.text(this, "", 18, Ui.PRIMARY);
        fileName.setVisibility(View.GONE);
        add(page, fileName, 16);
        status = Ui.text(this, getString(R.string.shared_plan_reading), 15, Ui.SECONDARY);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        add(page, status, 12);

        importButton = Ui.button(this, getString(R.string.shared_plan_import), true);
        importButton.setVisibility(View.GONE);
        importButton.setOnClickListener(view -> savePlan());
        add(page, importButton, 20);
        Button cancel = Ui.button(this, getString(android.R.string.cancel), false);
        cancel.setOnClickListener(view -> finish());
        add(page, cancel, 8);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Ui.BACKGROUND);
        scroll.addView(page);
        return scroll;
    }

    private void add(LinearLayout page, View view, int marginDp) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = Ui.dp(this, marginDp);
        page.addView(view, params);
    }

    private void showPreview(SharedPlanImport.Preview result) {
        if (result.error() != 0) {
            status.setText(result.error());
            return;
        }
        preview = result;
        fileName.setText(result.name());
        fileName.setVisibility(View.VISIBLE);
        int count = result.steps().size();
        status.setText(getResources().getQuantityString(R.plurals.shared_plan_link_count, count, count));
        importButton.setVisibility(View.VISIBLE);
    }

    private void savePlan() {
        if (preview == null || isFinishing()) return;
        importButton.setEnabled(false);
        int keys;
        try {
            keys = PlanRepository.savePlan(this, preview.name(), preview.steps());
        } catch (IOException | SecurityException error) {
            importButton.setEnabled(true);
            Toast.makeText(this, R.string.plan_import_failed, Toast.LENGTH_LONG).show();
            return;
        }
        if (OverlayService.isRunning()) {
            startService(new Intent(this, OverlayService.class).setAction(OverlayService.ACTION_RELOAD));
        }
        String total = getResources().getQuantityString(R.plurals.plan_total_keys, keys, keys);
        Toast.makeText(this, getString(R.string.plan_imported, preview.steps().size(), total), Toast.LENGTH_LONG).show();
        startActivity(MainActivity.showPlansIntent(this));
        finish();
    }
}
