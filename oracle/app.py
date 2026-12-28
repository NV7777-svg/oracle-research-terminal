import os
from pathlib import Path
from fastapi import FastAPI, HTTPException, Response, Request as HTTPRequest
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from .agent import connection, run
app=FastAPI(title="ORACLE Financial Research",version="0.6.2",docs_url=None,redoc_url=None)
# The research API is local-only. The public demo is static.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost","127.0.0.1"])
@app.middleware("http")
async def local_browser_security(request:HTTPRequest, call_next):
    if request.method=="POST":
        origin=request.headers.get("origin")
        if origin and origin not in {"http://"+request.headers.get("host",""),"https://"+request.headers.get("host","")}:
            return JSONResponse({"detail":"Cross-origin requests are not allowed"},status_code=403)
        if request.headers.get("content-type","").split(";")[0].strip().lower()!="application/json":
            return JSONResponse({"detail":"JSON content required"},status_code=415)
        length=request.headers.get("content-length")
        if request.headers.get("transfer-encoding") or (length and (not length.isdigit() or int(length)>8192)):
            return JSONResponse({"detail":"Request too large or unbounded"},status_code=413)
    response=await call_next(request)
    response.headers["X-Content-Type-Options"]="nosniff"
    response.headers["Referrer-Policy"]="no-referrer"
    response.headers["X-Frame-Options"]="DENY"
    response.headers["Content-Security-Policy"]="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"
    return response
class Request(BaseModel):
    question:str=Field(min_length=1,max_length=650)
@app.get("/api/health")
def health():
    try:
        with connection() as c:
            return {"status":"ok","fact_count":c.execute("SELECT count(*) FROM facts").fetchone()[0],
                    "passage_count":c.execute("SELECT count(*) FROM passages").fetchone()[0],
                    "as_of":c.execute("SELECT value FROM metadata WHERE key='as_of'").fetchone()[0],
                    "mode":"local LLM configured" if os.getenv("ORACLE_OLLAMA_MODEL") else "verified tools / no model"}
    except Exception:raise HTTPException(503,"Research snapshot unavailable")
@app.get("/api/companies")
def companies():
    with connection() as c:
        return [dict(r) for r in c.execute("SELECT * FROM companies ORDER BY ticker")]
@app.post("/api/ask")
def ask(req:Request,response:Response):
    response.headers["Cache-Control"]="no-store"
    try:return run(req.question,model=os.getenv("ORACLE_OLLAMA_MODEL") or None)
    except (OSError, RuntimeError):raise HTTPException(503,"Research service unavailable")
app.mount("/",StaticFiles(directory=Path(__file__).resolve().parents[1]/"web",html=True),name="web")
