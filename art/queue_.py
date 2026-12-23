"""Runs long jobs one after another inside Blender without holding the connection open. Progress goes to a log file."""
import bpy, os, time, tempfile, traceback, io, contextlib
LOG = os.path.join(tempfile.gettempdir(), "paddle-up-bake", "log.txt")
JOBS = []
def say(*a): open(LOG, "a").write(" ".join(map(str, a)) + "\n")
def tick():
    if not JOBS: say("ALL DONE"); return None
    n, f = JOBS.pop(0); t = time.time(); b = io.StringIO()
    try:
        with contextlib.redirect_stdout(b): f()
        say("ok", n, round(time.time() - t, 1), b.getvalue().replace("\n", " | ")[:600])
    except Exception: say("FAIL", n, traceback.format_exc()[-1500:]); JOBS.clear()
    return .05
def run(jobs): open(LOG, "w").close(); JOBS[:] = jobs; bpy.app.timers.register(tick, first_interval=.2)
