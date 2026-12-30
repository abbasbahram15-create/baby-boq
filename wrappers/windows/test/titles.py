# The titles of all windows on this screen (X11), one on each line: what stands above a window of the system, such as "Save as"
import ctypes as c
X = c.CDLL('libX11.so.6'); V, U, P = c.c_void_p, c.c_ulong, c.POINTER
X.XOpenDisplay.restype = V; X.XDefaultRootWindow.restype = U; X.XDefaultRootWindow.argtypes = [V]; X.XInternAtom.restype = U; X.XInternAtom.argtypes = [V, c.c_char_p, c.c_int]
X.XQueryTree.argtypes = [V, U] + [V] * 4; X.XGetWindowProperty.argtypes = [V, U, U, c.c_long, c.c_long, c.c_int, U] + [V] * 5
d = X.XOpenDisplay(None); NAME = X.XInternAtom(d, b'_NET_WM_NAME', 0)
def walk(w):
    t, f, n, l, p = U(), c.c_int(), U(), U(), c.c_char_p(); X.XGetWindowProperty(d, w, NAME, 0, 300, 0, 0, c.byref(t), c.byref(f), c.byref(n), c.byref(l), c.byref(p))
    if p.value: print(p.value.decode('utf8', 'replace'))
    r, q, k, m = U(), U(), P(U)(), c.c_uint(); X.XQueryTree(d, w, c.byref(r), c.byref(q), c.byref(k), c.byref(m))
    for i in range(m.value): walk(k[i])
walk(X.XDefaultRootWindow(d))
