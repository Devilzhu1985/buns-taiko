package io.github.devilzhu1985.bunstaiko;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.ProgressBar;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.IOException;
import java.io.InterruptedIOException;
import java.util.Arrays;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** User-initiated, in-app updates for the GitHub-distributed Android build. */
public final class AppUpdater {
    public static final class ApkProvider extends FileProvider {}

    private final Activity activity;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final File root, verified;
    private AlertDialog dialog;
    private Runnable deferred;
    private boolean foreground;
    private volatile int generation;

    AppUpdater(Activity activity) {
        this.activity = activity;
        root = new File(activity.getCacheDir(), "updates");
        verified = new File(root, "verified");
        worker.execute(() -> {
            // After a successful upgrade the installer no longer needs the previous file.
            File[] files = verified.listFiles();
            if (files != null) for (File f : files) {
                if (f.getName().matches("[0-9]{1,8}\\.apk")
                        && Integer.parseInt(f.getName().split("\\.")[0]) <= BuildConfig.VERSION_CODE)
                    f.delete();
            }
            new File(root, "pending.apk").delete();
        });
    }

    void pause() { foreground = false; }
    void resume() {
        foreground = true;
        Runnable next = deferred;
        deferred = null;
        if (next != null) next.run();
    }
    void close() {
        ++generation;
        deferred = null;
        dismiss();
        worker.shutdownNow();
    }

    private void dismiss() {
        if (dialog != null) dialog.dismiss();
        dialog = null;
    }

    private void present(int id, Runnable task) {
        activity.runOnUiThread(() -> {
            if (id != generation || activity.isFinishing() || activity.isDestroyed()) return;
            if (foreground) task.run();
            else deferred = () -> present(id, task);
        });
    }

    private void cancel() {
        ++generation;
        deferred = null;
        dismiss();
    }

    private void show(AlertDialog.Builder builder) {
        dismiss();
        dialog = builder.create();
        dialog.setCanceledOnTouchOutside(false);
        dialog.show();
    }

    private void failure(String message, Runnable retry) {
        show(new AlertDialog.Builder(activity).setTitle("暂时无法更新").setMessage(message)
                .setPositiveButton("重试", (d,w) -> retry.run()).setNegativeButton("稍后", null));
    }

    void check() {
        final int id = ++generation;
        show(new AlertDialog.Builder(activity).setTitle("正在检查更新…")
                .setMessage("当前版本 v" + BuildConfig.VERSION_NAME)
                .setNegativeButton("取消", (d,w) -> cancel()).setOnCancelListener(d -> cancel()));
        worker.execute(() -> {
            try {
                UpdateRelease release = UpdateRelease.latest();
                present(id, () -> offer(release));
            } catch (Exception e) {
                present(id, () -> failure("无法获取最新版本，请检查网络后重试。", this::check));
            }
        });
    }

    private File apk(UpdateRelease release) { return new File(verified, release.code + ".apk"); }

    private void offer(UpdateRelease release) {
        AlertDialog.Builder box = new AlertDialog.Builder(activity);
        if (release.code <= BuildConfig.VERSION_CODE) {
            show(box.setTitle("已是最新版本").setMessage("当前正式版 v" + BuildConfig.VERSION_NAME)
                    .setPositiveButton("知道了", null));
            return;
        }
        boolean cached = apk(release).length() == release.size;
        String detail = cached ? "安装包已下载，将重新校验。" :
                "在游戏内下载 " + mb(release.size) + " MB，校验完成后由系统确认安装。";
        show(box.setTitle("发现新版本 v" + release.version)
                .setMessage("当前版本 v" + BuildConfig.VERSION_NAME + "\n\n" + detail + "\n更新会保留成绩和设置。")
                .setPositiveButton(cached ? "继续安装" : "立即更新", (d,w) -> prepare(release))
                .setNegativeButton("稍后", null));
    }

    private static String mb(long bytes) { return String.format(Locale.ROOT, "%.1f", bytes / 1000000.0); }

    private void prepare(UpdateRelease release) {
        final int id = ++generation;
        ProgressBar progress = new ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal);
        int padding = Math.round(24 * activity.getResources().getDisplayMetrics().density);
        progress.setPadding(padding, 0, padding, padding / 2);
        progress.setMax(100);
        progress.setIndeterminate(true);
        show(new AlertDialog.Builder(activity).setTitle("更新至 v" + release.version)
                .setMessage("正在检查安装包…").setView(progress)
                .setNegativeButton("取消", (d,w) -> cancel()).setOnCancelListener(d -> cancel()));
        worker.execute(() -> {
            File temp = new File(root, "pending.apk");
            File ready = apk(release);
            try {
                if (!verified.isDirectory() && !verified.mkdirs()) throw new IOException();
                if (!release.matches(ready)) {
                    if (ready.exists()) ready.delete();
                    if (root.getUsableSpace() < release.size + 8L * 1024 * 1024) {
                        present(id, () -> failure("可用空间不足，请清理空间后重试。", () -> prepare(release)));
                        return;
                    }
                    int[] last = {-1};
                    release.download(temp, bytes -> {
                        if (id != generation) throw new InterruptedIOException();
                        int percent = (int) (100 * bytes / release.size);
                        if (percent == last[0]) return;
                        last[0] = percent;
                        activity.runOnUiThread(() -> {
                            if (id != generation || dialog == null) return;
                            progress.setIndeterminate(false);
                            progress.setProgress(percent);
                            dialog.setMessage(percent == 100 ? "正在校验文件和签名…" :
                                    "正在下载 " + percent + "%　" + mb(bytes) + " / " + mb(release.size) + " MB");
                        });
                    });
                    if (id != generation) return;
                    if (!release.matches(temp) || !sameApp(temp, release)) throw new SecurityException();
                    if (!temp.renameTo(ready)) throw new IOException();
                } else if (!sameApp(ready, release)) {
                    throw new SecurityException();
                }
                present(id, () -> install(release));
            } catch (SecurityException e) {
                ready.delete();
                present(id, () -> failure("安装包校验未通过，已停止安装。请重新检查更新。", this::check));
            } catch (Exception e) {
                present(id, () -> failure("更新下载未完成，请检查网络或存储空间。", () -> prepare(release)));
            } finally {
                temp.delete();
            }
        });
    }

    @SuppressWarnings("deprecation")
    private boolean sameApp(File apk, UpdateRelease release) throws PackageManager.NameNotFoundException {
        PackageManager pm = activity.getPackageManager();
        boolean modern = Build.VERSION.SDK_INT >= 28;
        int flags = modern ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo current = pm.getPackageInfo(activity.getPackageName(), flags);
        PackageInfo next = pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
        if (next == null || !current.packageName.equals(next.packageName)
                || !release.version.equals(next.versionName)
                || release.code <= BuildConfig.VERSION_CODE
                || (modern ? next.getLongVersionCode() : next.versionCode) != release.code) return false;
        if (modern && (current.signingInfo == null || next.signingInfo == null)) return false;
        Signature[] a = modern ? current.signingInfo.getApkContentsSigners() : current.signatures;
        Signature[] b = modern ? next.signingInfo.getApkContentsSigners() : next.signatures;
        return a != null && a.length > 0 && Arrays.equals(a, b);
    }

    private void install(UpdateRelease release) {
        dismiss();
        try {
            if (!activity.getPackageManager().canRequestPackageInstalls()) {
                show(new AlertDialog.Builder(activity).setTitle("允许软糖太鼓安装更新")
                        .setMessage("首次更新需要系统授权。请在下一页允许此来源安装应用，再返回游戏继续。安装前仍会由你确认。")
                        .setPositiveButton("去设置", (d,w) -> requestPermission(release))
                        .setNegativeButton("稍后", null));
                return;
            }
            Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".updates", apk(release));
            Intent installer = new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivity(installer);
        } catch (RuntimeException e) {
            failure("系统未能打开安装程序。请检查安装权限或设备限制。", () -> prepare(release));
        }
    }

    private void requestPermission(UpdateRelease release) {
        try {
            activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + activity.getPackageName())));
            deferred = () -> {
                if (activity.getPackageManager().canRequestPackageInstalls()) prepare(release);
                else show(new AlertDialog.Builder(activity).setTitle("更新已暂停")
                        .setMessage("已保留下载的安装包。稍后点「检查更新」即可继续。")
                        .setPositiveButton("知道了", null));
            };
        } catch (RuntimeException e) {
            failure("请在系统设置中允许软糖太鼓安装应用，然后重试。", () -> prepare(release));
        }
    }
}
