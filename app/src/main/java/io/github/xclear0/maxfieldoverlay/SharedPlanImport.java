package io.github.xclear0.maxfieldoverlay;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.provider.OpenableColumns;

import java.io.IOException;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

final class SharedPlanImport {
    private static final Executor READER = Executors.newSingleThreadExecutor();

    record Job(CompletableFuture<Preview> result) {}

    record Preview(String name, List<LinkStep> steps, int error) {
        static Preview failed(int error) {
            return new Preview("", Collections.emptyList(), error);
        }
    }

    private SharedPlanImport() {}

    static Uri document(Context context, Intent intent) {
        if (intent == null) return null;
        try {
            Uri uri;
            if (Intent.ACTION_VIEW.equals(intent.getAction())) {
                uri = intent.getData();
            } else if (Intent.ACTION_SEND.equals(intent.getAction())) {
                uri = sharedAttachment(intent);
            } else {
                return null;
            }
            // Accept only a document granted by the sender, never a link or file path.
            if (uri == null || uri.getAuthority() == null
                    || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) return null;
            return context.checkUriPermission(uri, Process.myPid(), Process.myUid(),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION) == PackageManager.PERMISSION_GRANTED ? uri : null;
        } catch (RuntimeException invalidIntent) {
            return null;
        }
    }

    private static Uri sharedAttachment(Intent intent) {
        Uri uri = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class)
                : intent.getParcelableExtra(Intent.EXTRA_STREAM);
        ClipData clip = intent.getClipData();
        if (clip == null) return uri;
        if (clip.getItemCount() != 1) return null;
        Uri clipUri = clip.getItemAt(0).getUri();
        if (uri == null) return clipUri;
        return clipUri == null || clipUri.equals(uri) ? uri : null;
    }

    static int fileRequiredMessage(boolean txtOnly) {
        return txtOnly ? R.string.open_plan_file_required : R.string.shared_plan_file_required;
    }

    static Job read(Context context, Uri uri, boolean txtOnly) {
        ContentResolver resolver = context.getApplicationContext().getContentResolver();
        return new Job(CompletableFuture.supplyAsync(() -> readPreview(resolver, uri, txtOnly), READER));
    }

    private static Preview readPreview(ContentResolver resolver, Uri uri, boolean txtOnly) {
        try {
            String name = fileName(resolver, uri);
            if (!isPlanFileName(name, txtOnly)) return Preview.failed(fileRequiredMessage(txtOnly));
            return new Preview(name, PlanParser.parse(resolver.openInputStream(uri)), 0);
        } catch (PlanParser.ParseException error) {
            return Preview.failed(error.messageRes);
        } catch (IOException | RuntimeException error) {
            return Preview.failed(R.string.plan_import_open_failed);
        }
    }

    static boolean isPlanFileName(String name, boolean txtOnly) {
        if (name == null || name.length() <= 4) return false;
        String lower = name.toLowerCase(Locale.ROOT);
        return lower.endsWith(".txt") || (!txtOnly && lower.endsWith(".csv"));
    }

    private static String fileName(ContentResolver resolver, Uri uri) {
        String column = OpenableColumns.DISPLAY_NAME;
        try (Cursor cursor = resolver.query(uri, new String[] {column}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(column);
                if (index >= 0) {
                    String name = cursor.getString(index);
                    if (name != null && !name.trim().isEmpty()) return name.trim();
                }
            }
        } catch (RuntimeException ignored) {
            // Some senders serve the file but don't expose its display name.
        }
        String name = uri.getLastPathSegment();
        return name == null ? null : name.substring(name.lastIndexOf('/') + 1).trim();
    }
}
