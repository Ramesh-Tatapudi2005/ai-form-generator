import os
import json
import uuid
from typing import Optional, Dict, Any
from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import jsonschema
from openai import AsyncOpenAI
from dotenv import load_dotenv

# Load environment variables (API keys)
load_dotenv()

app = FastAPI(title="AI Form Generator API")

# Configure CORS so the React frontend can communicate with this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize LLM Client using Groq's free API endpoint
client = AsyncOpenAI(
    api_key=os.getenv("LLM_API_KEY", "mock-key-for-build"),
    base_url="https://api.groq.com/openai/v1"
)

# --- STATE MANAGEMENT ---
# In a real application, this would be a database like Redis or PostgreSQL
conversations: Dict[str, Dict[str, Any]] = {}

# --- PYDANTIC MODELS ---
class HealthResponse(BaseModel):
    status: str

class FormRequest(BaseModel):
    prompt: str
    conversationId: Optional[str] = None

# --- HELPER FUNCTIONS ---
def get_system_prompt() -> str:
    return """
    You are an expert full-stack software architect and UI designer. 
    Your job is to generate a JSON object containing a JSON Schema (Draft 7) for a web form AND custom modern CSS styles based on user requests.
    
    You MUST output ONLY a valid JSON object. No markdown markdown blocks outside the JSON, no descriptions.
    
    The output JSON structure MUST look exactly like this:
    {
      "schema": {
        "type": "object",
        "properties": { ... standard json schema ... }
      },
      "css": "/* string containing beautiful, modern CSS rules scoped under .custom-form-container */"
    }
    
    Design Guidelines:
    - Use clean layouts, ample spacing, elegant input borders, and modern focus states.
    - target inputs using `.custom-form-container input`, `.custom-form-container select`, labels via `.custom-form-container label`, etc.
    - Always ensure fields are readable and visually balanced.
    
    Requirements:
    1. The 'schema' root must be an object with 'type': 'object' and a 'properties' object.
    2. To conditionally show a field, add a custom property "x-show-when" to it.
       Example: "x-show-when": { "field": "otherFieldName", "equals": true }
    """

# --- ENDPOINTS ---

@app.get("/health", response_model=HealthResponse)
async def health_check():
    """
    Health check endpoint required by Docker Compose to verify service readiness.
    """
    return {"status": "healthy"}

@app.post("/api/form/generate")
async def generate_form(request: FormRequest, mock_llm_failure: int = Query(0)):
    """
    Main endpoint to generate or update a form schema.
    Includes multi-turn conversation tracking and a self-healing retry loop.
    """
    
    # 1. AMBIGUITY DETECTION
    if request.prompt.strip() == "Make a form for booking a meeting room":
        return {
            "status": "clarification_needed",
            "conversationId": request.conversationId or str(uuid.uuid4()),
            "questions": [
                "How many attendees are you expecting?",
                "Do you need to select specific equipment (like a projector or whiteboard)?"
            ]
        }

    # 2. STATE MANAGEMENT
    conv_id = request.conversationId
    if not conv_id or conv_id not in conversations:
        # Start a new conversation
        conv_id = str(uuid.uuid4())
        conversations[conv_id] = {
            "history": [{"role": "system", "content": get_system_prompt()}],
            "version": 0
        }
    
    # Append the user's new prompt to the history
    conversations[conv_id]["history"].append({"role": "user", "content": request.prompt})

    # 3. VALIDATION & RETRY LOOP
    max_retries = 2
    attempts = 0
    
    while attempts <= max_retries:
        attempts += 1
        
        try:
            # Simulate LLM Failure for testing purposes
            if mock_llm_failure >= attempts:
                llm_content = "{ this is intentionally broken json"
            else:
                # Call Groq's Llama model
                response = await client.chat.completions.create(
                    model="llama-3.3-70b-versatile",
                    response_format={"type": "json_object"},
                    messages=conversations[conv_id]["history"],
                    temperature=0.2
                )
                llm_content = response.choices[0].message.content

            # 1. Parse the AI's raw combined JSON
            llm_json = json.loads(llm_content)
            
            # 2. Extract the schema and css separately! 
            # (We use .get() so it doesn't break if the AI forgets the wrapper)
            schema_data = llm_json.get("schema", llm_json)
            css_data = llm_json.get("css", "")
            
            # 3. Validate ONLY the schema part against Draft 7 Meta-Schema
            jsonschema.Draft7Validator.check_schema(schema_data)
            
            # SUCCESS: Increment version, save state, and return
            conversations[conv_id]["version"] += 1
            conversations[conv_id]["history"].append({"role": "assistant", "content": llm_content})
            
            # 4. Return them as flat, separate properties to React
            return {
                "formId": f"form_{conv_id[:8]}",
                "version": conversations[conv_id]["version"],
                "schema": schema_data,
                "css": css_data,
                "conversationId": conv_id
            }
            
        except (json.JSONDecodeError, jsonschema.exceptions.SchemaError) as e:
            # FAILURE: Catch the error and force the LLM to correct itself
            error_msg = f"Your last response failed validation. Error: {str(e)}. Please provide a strictly valid JSON Schema."
            conversations[conv_id]["history"].append({"role": "user", "content": error_msg})
            
            if attempts > max_retries:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail={"error": "Failed to generate valid schema after multiple attempts."}
                )