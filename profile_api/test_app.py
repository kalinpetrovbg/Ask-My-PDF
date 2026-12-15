import sqlite3
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from profile_api.app import create_app, MODELS

class Client:
    calls=[]
    def __init__(self,api_key,**kwargs):
        self.key=api_key
        self.responses=self
    def __enter__(self): return self
    def __exit__(self,*args): pass
    def create(self,**kwargs):
        self.calls.append((self.key,kwargs))
        return SimpleNamespace(output_text="PDF overview [page 1]")

class ProfileTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=Path(self.tmp.name)/"db.sqlite"
        self.key=Fernet.generate_key()
        self.app=create_app(db_path=self.path,encryption_key=self.key,secure_cookie=False,client_factory=Client)
        self.client=TestClient(self.app,headers={"X-AskMyPDF":"1"})
        Client.calls.clear()
    def tearDown(self):
        self.client.close();self.tmp.cleanup()
    def register(self,client=None,name="alice"):
        c=client or self.client
        return c.post("/api/register",json={"username":name,"password":"test-password-123"})
    def test_persistence_and_isolation(self):
        self.assertEqual(self.register().status_code,200)
        key="sk-example-not-real-test-key"
        saved=self.client.put("/api/settings",json={"api_key":key,"model":MODELS[1]})
        self.assertEqual(saved.status_code,200);self.assertNotIn(key,saved.text)
        with sqlite3.connect(self.path) as con:
            stored=con.execute("SELECT api_key FROM users").fetchone()[0]
            self.assertNotEqual(stored,key.encode());self.assertEqual(Fernet(self.key).decrypt(stored),key.encode())
        self.client.post("/api/logout",json={})
        self.assertEqual(self.client.get("/api/profile").status_code,401)
        self.assertEqual(self.client.post("/api/login",json={"username":"alice","password":"test-password-123"}).status_code,200)
        self.assertTrue(self.client.get("/api/profile").json()["has_key"])
        with TestClient(self.app,headers={"X-AskMyPDF":"1"}) as other:
            self.assertEqual(self.register(other,"bob").status_code,200)
            self.assertFalse(other.get("/api/profile").json()["has_key"])
            self.assertEqual(other.post("/api/answer",json={"question":"summary","context":"test"}).status_code,409)
        result=self.client.post("/api/answer",json={"question":"What is this about?","context":"a.pdf page 1: example"})
        self.assertEqual(result.status_code,200);self.assertEqual(Client.calls[0][0],key)
        self.assertFalse(Client.calls[0][1]["store"])
        self.assertEqual(Client.calls[0][1]["model"],MODELS[1])
        self.assertEqual(self.client.delete("/api/settings/key").status_code,200)
        self.assertFalse(self.client.get("/api/profile").json()["has_key"])
    def test_validation_auth_csrf(self):
        self.assertEqual(self.client.get("/api/profile").status_code,401)
        self.assertEqual(self.client.put("/api/settings",json={"model":MODELS[0]}).status_code,401)
        self.assertEqual(TestClient(self.app).post("/api/register",json={"username":"alice","password":"test-password-123"}).status_code,403)
        self.assertEqual(self.register().status_code,200)
        self.assertEqual(self.client.put("/api/settings",json={"model":"unknown"}).status_code,400)
        secret="sk-"+("x"*600)
        response=self.client.put("/api/settings",json={"api_key":secret,"model":MODELS[0]})
        self.assertEqual(response.status_code,422);self.assertNotIn(secret,response.text)
        self.assertEqual(self.client.post("/api/answer",json={"question":"q","context":"x"*120001}).status_code,422)
