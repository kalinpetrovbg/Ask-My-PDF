import os
import streamlit as st
from frontend import auth

def ensure_login(key_prefix: str = "main") -> bool:
    """
    Render a login form in the sidebar if not authenticated.
    Returns True if the user is logged in, False otherwise.
    """
    k = lambda n: f"{key_prefix}:{n}"

    auth.bootstrap(key_prefix)  # populate session_state from cookie if valid

    is_auth = st.session_state.get(k("is_auth"), False)
    show_login = st.session_state.get(k("show_login"), False)  # default collapsed

    with st.sidebar.expander("🔐 Login", expanded=show_login):
        if is_auth:
            st.write(f"Signed in as **{st.session_state.get(k('auth_user'), 'unknown')}**")
            if st.button("Log out", use_container_width=True, key=k("logout_btn")):
                auth.logout(key_prefix)
                st.session_state[k("show_login")] = False
                st.rerun()
        else:
            st.caption("Login to be able to upload files.")
            with st.form(k("login_form")):
                u = st.text_input("Username", key=k("login_user"))
                p = st.text_input("Password", type="password", key=k("login_pwd"))
                ok = st.form_submit_button("Log in", use_container_width=True)

            if ok:
                if auth.login(u, p, key_prefix):
                    st.session_state[k("show_login")] = False
                    st.rerun()
                else:
                    st.session_state[k("show_login")] = True  # reopen on failure
                    st.sidebar.error("Invalid credentials.")
                    st.rerun()

    return st.session_state.get(k("is_auth"), False)
