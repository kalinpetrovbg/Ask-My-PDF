import os, time, streamlit as st
from streamlit_cookies_manager import EncryptedCookieManager

cookies = EncryptedCookieManager(
    prefix="ragapp_", password=os.environ.get("COOKIE_SECRET", "change_me")
)
if not cookies.ready():
    st.stop()

AUTH_COOKIE, USER_COOKIE, EXP_COOKIE = "is_auth", "auth_user", "auth_exp"
AUTH_TTL_SECONDS = None  # set to e.g. 7*24*60*60 to auto-expire

def _cookie_valid():
    if cookies.get(AUTH_COOKIE) != "1":
        return False
    if AUTH_TTL_SECONDS is None:
        return True
    exp = cookies.get(EXP_COOKIE)
    try:
        return exp is not None and time.time() < float(exp)
    except Exception:
        return False

def bootstrap(prefix="main"):
    k = lambda n: f"{prefix}:{n}"
    if _cookie_valid():
        st.session_state.setdefault(k("is_auth"), True)
        st.session_state.setdefault(k("auth_user"), cookies.get(USER_COOKIE, "user"))

def login(username: str, password: str, prefix="main") -> bool:
    k = lambda n: f"{prefix}:{n}"
    expected_user = os.environ.get("APP_USERNAME") or "admin"
    expected_pwd  = os.environ.get("APP_PASSWORD") or "admin"
    ok = (username == expected_user and password == expected_pwd)
    if ok:
        st.session_state[k("is_auth")] = True
        st.session_state[k("auth_user")] = username
        cookies[AUTH_COOKIE] = "1"
        cookies[USER_COOKIE] = username
        if AUTH_TTL_SECONDS:
            cookies[EXP_COOKIE] = str(time.time() + AUTH_TTL_SECONDS)
        cookies.save()
    return ok

def logout(prefix="main"):
    k = lambda n: f"{prefix}:{n}"
    st.session_state[k("is_auth")] = False
    st.session_state[k("auth_user")] = ""
    cookies[AUTH_COOKIE] = "0"
    cookies.pop(USER_COOKIE, None)
    cookies.pop(EXP_COOKIE, None)
    cookies.save()

def require_auth(prefix="main"):
    k = lambda n: f"{prefix}:{n}"
    if not st.session_state.get(k("is_auth"), False) and not _cookie_valid():
        st.session_state[k("show_login")] = True
        st.sidebar.warning("Please log in to continue.")
        st.stop()
