// Android 9 cannot end the process of a page that hangs. So this small window, which lives in a process of its own, ends the whole program and opens it again.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Process;

public class Restart extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); int pid = getIntent().getIntExtra("pid", 0); if (pid > 0 && pid != Process.myPid()) Process.killProcess(pid);
        startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK)); finish(); Runtime.getRuntime().exit(0);
    }
}
