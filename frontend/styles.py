import streamlit as st


def inject_css():
    css = """
    <style>
    .main .block-container { padding-top: 0.5rem; padding-bottom: 1rem; }
    section[data-testid="stSidebar"] .block-container { padding-top: 0.5rem; }
    div[data-testid="stChatInput"] { margin-top: 0.25rem; }

    [data-testid="stChatMessage"][class*="user"] { justify-content: flex-end; }
    .user-bubble {
        background-color: #DCF8C6;
        padding: 0.25rem 1rem;
        border-radius: 1rem;
        max-width: 80%;
        text-align: left;
        display: inline-block;
    }

    [data-testid="stChatMessage"][class*="assistant"] { justify-content: flex-start; }
    .assistant-bubble {
        background-color: #F1F0F0;
        padding: 0.25rem 1rem;
        border-radius: 1rem;
        max-width: 80%;
        text-align: left;
        display: inline-block;
    }
    
    /* Generic selector to target all chat messages */
    [data-testid="stChatMessage"] {
        background-color: transparent !important;
        box-shadow: none !important;
    }
    
    div[data-testid="stCaptionContainer"] p {
        font-size: 1rem !important;
    }

    </style>
    """
    st.markdown(css, unsafe_allow_html=True)
