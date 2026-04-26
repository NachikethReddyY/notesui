import { useState } from 'react';
import { apiRequest } from '../lib/api.js';

const samplePayload = {
  message: 'Hello from the LLM Wiki test bench',
  intent: 'Validate backend wiring'
};

function TestPage() {
  const [endpoint, setEndpoint] = useState('/api/test/echo');
  const [payload, setPayload] = useState(JSON.stringify(samplePayload, null, 2));
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function runRequest(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const parsed = payload.trim() ? JSON.parse(payload) : {};
      const response = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(parsed)
      });
      setResult(JSON.stringify(response, null, 2));
    } catch (requestError) {
      setError(requestError.message);
      setResult('');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="test-page card">
      <h1>Test Interface</h1>
      <p className="muted">
        Use this panel to validate local API routes and inspect raw JSON. AI and agent pipelines can be plugged in here next.
      </p>

      <form onSubmit={runRequest} className="test-form">
        <label>
          Endpoint
          <input value={endpoint} onChange={(event) => setEndpoint(event.target.value)} />
        </label>

        <label>
          JSON Payload
          <textarea
            value={payload}
            onChange={(event) => setPayload(event.target.value)}
            rows={10}
            className="mono"
          />
        </label>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Running...' : 'Run Request'}
        </button>
      </form>

      {error ? <p className="error-banner">{error}</p> : null}

      <div className="result-viewer">
        <h2>Raw Response</h2>
        <pre className="mono">{result || 'No response yet.'}</pre>
      </div>
    </section>
  );
}

export default TestPage;
