import React, { useState, useMemo } from 'react';
import axios from 'axios';
import Form from '@rjsf/core';
import validator from '@rjsf/validator-ajv8';

// --- SCHEMA PARSING LOGIC (Conditional Visibility) ---
const computeVisibleSchema = (schema, rootFormData) => {
  if (!schema || !schema.properties) return schema;

  const processNode = (node) => {
    if (!node || node.type !== 'object' || !node.properties) return node;
    const newNode = { ...node, properties: {} };
    
    for (const [key, field] of Object.entries(node.properties)) {
      if (field['x-show-when']) {
        const condition = field['x-show-when'];
        if (rootFormData?.[condition.field] !== condition.equals) continue;
      }
      if (field.type === 'object') {
        newNode.properties[key] = processNode(field);
      } else {
        newNode.properties[key] = field;
      }
    }
    return newNode;
  };

  return processNode(schema);
};

// --- DIFFING LOGIC ---
const calculateDiff = (oldSchema, newSchema) => {
  if (!oldSchema || !newSchema) return [];
  const oldProps = oldSchema.properties || {};
  const newProps = newSchema.properties || {};
  const diffs = [];

  for (const key in newProps) {
    if (!oldProps[key]) {
      diffs.push(`+ ${key}`);
    } else if (JSON.stringify(oldProps[key]) !== JSON.stringify(newProps[key])) {
      diffs.push(`~ ${key}`);
    }
  }
  for (const key in oldProps) {
    if (!newProps[key]) {
      diffs.push(`- ${key}`);
    }
  }
  return diffs;
};

const App = () => {
  const [prompt, setPrompt] = useState('');
  const [conversationId, setConversationId] = useState(null);
  
  // App State
  const [formSchema, setFormSchema] = useState(null);
  const [previousSchema, setPreviousSchema] = useState(null);
  const [formCss, setFormCss] = useState(''); // NEW: Tracks the dynamic AI-generated CSS
  
  const [formData, setFormData] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);

  const visibleSchema = useMemo(() => {
    return computeVisibleSchema(formSchema, formData);
  }, [formSchema, formData]);

  const diffResults = useMemo(() => {
    return calculateDiff(previousSchema, formSchema);
  }, [previousSchema, formSchema]);

  const handleGenerateForm = async (e) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setIsLoading(true);
    setChatHistory(prev => [...prev, { role: 'user', content: prompt }]);

    try {
      const response = await axios.post('http://localhost:8080/api/form/generate', {
        prompt: prompt,
        conversationId: conversationId
      });

      const data = response.data;

      if (data.status === 'clarification_needed') {
        setConversationId(data.conversationId);
        setChatHistory(prev => [
          ...prev, 
          { role: 'assistant', content: `Can you clarify? \n${data.questions.join('\n')}` }
        ]);
      } else if (data.schema) {
        setConversationId(data.conversationId); 
        setPreviousSchema(formSchema);
        setFormSchema(data.schema);
        
        // NEW: Capture the generated CSS styling from the AI layout payload
        if (data.css) {
          setFormCss(data.css);
        }
        
        setFormData({}); 
        setChatHistory(prev => [
          ...prev, 
          { role: 'assistant', content: `Form and styles updated to version ${data.version}!` }
        ]);
      }
    } catch (error) {
      console.error("API Error:", error);
      setChatHistory(prev => [...prev, { role: 'assistant', content: "Error generating form." }]);
    } finally {
      setIsLoading(false);
      setPrompt('');
    }
  };

  // --- EXPORT LOGIC ---
  const handleExportJson = () => {
    const fullPackage = { schema: formSchema, css: formCss };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(fullPackage, null, 2));
    const downloadNode = document.createElement('a');
    downloadNode.setAttribute("href", dataStr);
    downloadNode.setAttribute("download", "form-config.json");
    document.body.appendChild(downloadNode);
    downloadNode.click();
    downloadNode.remove();
  };

  const handleCopyCode = () => {
    // NEW: Bundles the CSS injection wrapper perfectly into the copied React production snippet!
    const code = `import React from 'react';\nimport Form from '@rjsf/core';\nimport validator from '@rjsf/validator-ajv8';\n\nconst MyGeneratedForm = () => {\n  const schema = ${JSON.stringify(formSchema, null, 2)};\n  const css = \`${formCss}\`;\n\n  return (\n    <div className="custom-form-container">\n      <style>{css}</style>\n      <Form schema={schema} validator={validator} />\n    </div>\n  );\n};\n\nexport default MyGeneratedForm;`;
    navigator.clipboard.writeText(code);
    alert("Full React Component & CSS Copied!");
  };

  const handleCopyCurl = () => {
    const curl = `curl -X POST http://localhost:8080/api/form/generate -H "Content-Type: application/json" -d '{"prompt": "A sample form"}'`;
    navigator.clipboard.writeText(curl);
    alert("cURL Command Copied!");
  };

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'sans-serif' }}>
      
      {/* Dynamic Style Injection Layer */}
      {formCss && <style>{formCss}</style>}

      {/* LEFT PANE: Chat Interface */}
      <div data-testid="chat-pane" style={{ width: '40%', borderRight: '1px solid #ccc', padding: '20px', display: 'flex', flexDirection: 'column' }}>
        <h2>AI Form Architect</h2>
        <div style={{ flex: 1, overflowY: 'auto', marginBottom: '20px', padding: '10px', background: '#f5f5f5', borderRadius: '8px' }}>
          {chatHistory.map((msg, idx) => (
            <div key={idx} style={{ margin: '10px 0', textAlign: msg.role === 'user' ? 'right' : 'left', color: msg.role === 'user' ? '#0066cc' : '#333' }}>
              <strong>{msg.role === 'user' ? 'You' : 'AI'}: </strong>
              <span style={{ whiteSpace: 'pre-line' }}>{msg.content}</span>
            </div>
          ))}
          {isLoading && <div style={{ color: 'gray' }}>AI is designing your form and styles...</div>}
        </div>
        <form onSubmit={handleGenerateForm} style={{ display: 'flex' }}>
          <input 
            type="text" 
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="E.g., Create a neon glassmorphism feedback form..."
            style={{ flex: 1, padding: '10px', border: '1px solid #ccc', borderRadius: '4px 0 0 4px' }}
          />
          <button type="submit" disabled={isLoading} style={{ padding: '10px 20px', background: '#0066cc', color: 'white', border: 'none', borderRadius: '0 4px 4px 0', cursor: 'pointer' }}>
            Send
          </button>
        </form>
      </div>

      {/* RIGHT PANE: Live Form Renderer */}
      <div data-testid="form-renderer-pane" style={{ width: '60%', padding: '40px', overflowY: 'auto', backgroundColor: '#e9ecef', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Render Form Container */}
        {/* Render Form Container */}
        <div 
          className="custom-form-container" 
          // FIX: If the AI generates CSS, remove the inline styles so the AI can control the background!
          style={formCss ? {} : { background: 'white', padding: '30px', borderRadius: '8px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}
        >
          {/* Hide the default header if the AI takes over so it doesn't clash with dark mode */}
          {!formCss && <h2 style={{ marginTop: 0 }}>Live Preview</h2>}
          
          {visibleSchema ? (
            <Form schema={visibleSchema} validator={validator} formData={formData} onChange={(e) => setFormData(e.formData)}>
              <button type="submit" style={{ display: 'none' }}>Submit</button>
            </Form>
          ) : (
            <p style={{ color: 'gray' }}>Your styled form layout will appear here.</p>
          )}
        </div>

        {/* Diff Panel */}
        {diffResults.length > 0 && (
          <div data-testid="schema-diff-panel" style={{ background: '#fff', padding: '20px', borderRadius: '8px', borderLeft: '4px solid #28a745' }}>
            <h3 style={{ marginTop: 0 }}>Schema Changes</h3>
            {diffResults.map((diff, i) => (
              <div key={i} style={{ 
                color: diff.startsWith('+') ? 'green' : diff.startsWith('-') ? 'red' : '#b8860b',
                fontFamily: 'monospace', fontSize: '14px', margin: '5px 0'
              }}>
                {diff}
              </div>
            ))}
          </div>
        )}

        {/* Export Panel */}
        {formSchema && (
          <div data-testid="export-panel" style={{ display: 'flex', gap: '10px', background: '#fff', padding: '20px', borderRadius: '8px' }}>
            <button data-testid="export-json-button" onClick={handleExportJson} style={{ padding: '10px', cursor: 'pointer', background: '#333', color: 'white', border: 'none', borderRadius: '4px' }}>
              Export Config
            </button>
            <button data-testid="copy-code-button" onClick={handleCopyCode} style={{ padding: '10px', cursor: 'pointer', background: '#61dafb', border: 'none', borderRadius: '4px', fontWeight: 'bold' }}>
              Copy React Code + CSS
            </button>
            <button data-testid="copy-curl-button" onClick={handleCopyCurl} style={{ padding: '10px', cursor: 'pointer', background: '#eee', border: '1px solid #ccc', borderRadius: '4px' }}>
              Copy cURL
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

export default App;