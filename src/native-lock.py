"""Hold canonical writer exclusion through actual child lifetime, including parent loss and child loss."""
import contextlib, fcntl, json, os, signal, subprocess, sys, tempfile, threading, time
shared_group = "--shared-group" in sys.argv
if shared_group:
    sys.argv.remove("--shared-group")
# The private opt-in pipe also covers a guard waiting to acquire the lock, before
# any provider exists to observe EOF. All members share the Worker-owned group.
if shared_group and os.environ.get("PIPELINE_PARENT_LIFETIME") == "stdin":
    def parent_lifetime():
        while os.read(0, 1):
            pass
        time.sleep(3)  # provider cancellation grace, not a work budget
        os.killpg(os.getpgrp(), signal.SIGKILL)
    threading.Thread(target=parent_lifetime, daemon=True).start()
nonblocking = sys.argv[1] == "--try"
if nonblocking:
    del sys.argv[1]
if sys.argv[1] == "--locks":
    count = int(sys.argv[2])
    # Locks are taken in the caller's order; every caller uses one fixed order per lock pair.
    paths, command = list(dict.fromkeys(sys.argv[3:3 + count])), sys.argv[3 + count:]
else:
    paths, command = [sys.argv[1]], sys.argv[2:]
def recorded_groups(ledger):
    """Groups host-process.mjs recorded as started and not settled."""
    groups = []
    try:
        with open(ledger) as rows:
            for row in (json.loads(line) for line in rows if line.strip()):
                if row["state"] == "started":
                    groups.append(row["pid"])
                elif row["pid"] in groups:
                    groups.remove(row["pid"])
    except (OSError, ValueError):
        pass
    return groups
def settle_groups(groups):
    """TERM, a short grace, then KILL; within the outer owner's escalation. True once no group remains."""
    def alive(pid):
        try:
            os.killpg(pid, 0)
            return True
        except ProcessLookupError:
            return False
        except PermissionError:
            return True
    for kind, grace in ((signal.SIGTERM, 1), (signal.SIGKILL, 0.5)):
        groups = [pid for pid in groups if alive(pid)]
        for pid in groups:
            with contextlib.suppress(ProcessLookupError, PermissionError):
                os.killpg(pid, kind)
        deadline = time.monotonic() + grace
        while any(map(alive, groups)) and time.monotonic() < deadline:
            time.sleep(0.02)
    return not any(map(alive, groups))
inherited = [int(fd) for fd in os.environ.get("PIPELINE_WRITER_LOCK_FDS", "").split(",") if fd]
for fd in inherited:
    if fd < 3:
        raise ValueError("Invalid inherited writer descriptor")
    os.fstat(fd)
with contextlib.ExitStack() as stack:
    locks = []
    for path in paths:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        lock = stack.enter_context(open(path, "a+"))
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | (fcntl.LOCK_NB if nonblocking else 0))
        except BlockingIOError:
            raise SystemExit(73)
        locks.append(lock)
    descriptors = sorted(set(inherited + [lock.fileno() for lock in locks]))
    # Command, preview and browser groups the child starts live outside its group and record themselves in this ledger, so a
    # lost child's effects settle before the locks are released; the separate child group is also settled because descendants
    # can close inherited descriptors. A shared-group guard uses its parent owner's ledger because that owner also settles after whole-group
    # termination; otherwise the ledger is private, never an outer owner's.
    ledger = os.environ.get("PIPELINE_OWNED_GROUPS") if shared_group else None
    if not ledger:
        handle, ledger = tempfile.mkstemp(prefix="pipeline-owned-groups-")
        os.close(handle)
        stack.callback(os.unlink, ledger)
    environment = dict(os.environ, PIPELINE_WRITER_LOCK_FDS=",".join(str(fd) for fd in descriptors), PIPELINE_OWNED_GROUPS=ledger)
    child = subprocess.Popen(command, env=environment, pass_fds=tuple(descriptors), start_new_session=not shared_group)
    def kill_child_group():
        try:
            os.killpg(child.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
    def cancel(signum, frame):
        # Forward TERM to the separate child group, then escalate within a fixed grace
        # shorter than the outer owner's, so the locks are held until the child settles.
        try:
            os.killpg(child.pid, signal.SIGTERM)
        except ProcessLookupError:
            return
        timer = threading.Timer(3, kill_child_group)
        timer.daemon = True
        timer.start()
    if not shared_group:
        signal.signal(signal.SIGTERM, cancel)
        signal.signal(signal.SIGINT, cancel)
    code = child.wait()
    if not settle_groups(recorded_groups(ledger) + ([] if shared_group else [child.pid])):
        sys.stderr.write("Owned process group settlement uncertain\n")
        code = code or 70
    raise SystemExit(code)
