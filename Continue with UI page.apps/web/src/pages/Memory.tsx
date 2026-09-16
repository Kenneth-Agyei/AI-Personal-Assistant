import React, { useState, useEffect } from "react";
import { Container, Header, Button, Input, Card, List, ListItem, Spinner, Alert } from "../../packages/ui/src/index";

export default function MemoryPage() {
  const [memories, setMemories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [newMemory, setNewMemory] = useState({ category: "fact", content: "", source: "" });
  const [editId, setEditId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const fetchMemories = async () => {
    setLoading(true);
    setError(null);
    try {
      const url = searchTerm ? `/api/memory/search?q=${encodeURIComponent(searchTerm)}&limit=20` : "/api/memory?limit=20";
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("Failed to load memories");
      const data = await res.json();
      setMemories(data);
    } catch (e: any) {
      setError(e.message);
      setMemories([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchMemories();
  }, [searchTerm]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemory.content) return;
    setLoading(true);
    try {
      const res = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(newMemory),
      });
      if (res.status === 409) {
        const d = await res.json();
        setError("Duplicate memory detected: " + d.existing_id);
      } else if (!res.ok) {
        throw new Error("Failed to add memory");
      } else {
        setNewMemory({ category: "fact", content: "", source: "" });
        fetchMemories();
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCorrect = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/memory/${id}/correct`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: editContent }),
      });
      if (!res.ok) throw new Error("Failed to correct memory");
      setEditId(null);
      setEditContent("");
      fetchMemories();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this memory?")) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/memory/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to delete memory");
      setMemories(memories.filter((m) => m.id !== id));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!token) return <Container><Alert variant="error">Please log in.</Alert></Container>;

  return (
    <Container>
      <Header>
        <h1>Memory</h1>
        <p>Personal context, facts, preferences, and knowledge.</p>
      </Header>

      <form onSubmit={handleAdd} style={{ marginBottom: "1.5rem" }}>
        <div style={{ display: "grid", gap: "0.5rem", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
          <Input label="Category" value={newMemory.category} onChange={(e) => setNewMemory({ ...newMemory, category: e.target.value })} placeholder="fact, preference, person" />
          <Input label="Content" value={newMemory.content} onChange={(e) => setNewMemory({ ...newMemory, content: e.target.value })} placeholder="What to remember" required />
          <Input label="Source" value={newMemory.source} onChange={(e) => setNewMemory({ ...newMemory, source: e.target.value })} placeholder="Where from" />
          <Button type="submit" variant="primary" loading={loading}>Add Memory</Button>
        </div>
      </form>

      <div style={{ marginBottom: "1rem" }}>
        <Input label="Search" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search memories..." />
      </div>

      {loading && <Spinner />}
      {error && <Alert variant="error">{error}</Alert>}
      {!loading && memories.length === 0 && <Alert variant="info">No memories found. Add your first memory above.</Alert>}

      <List>
        {memories.map((m) => (
          <ListItem key={m.id} variant="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
              <div>
                <h3 style={{ textTransform: "capitalize" }}>{m.category}</h3>
                {editId === m.id ? (
                  <div>
                    <Input value={editContent} onChange={(e) => setEditContent(e.target.value)} />
                    <Button size="small" onClick={() => handleCorrect(m.id)}>Save Correction</Button>
                    <Button size="small" variant="outline" onClick={() => { setEditId(null); setEditContent(""); }}>Cancel</Button>
                  </div>
                ) : (
                  <p>{m.content}</p>
                )}
                <small>Confidence: {m.confidence} | Source: {m.source || "none"} | State: {m.lifecycle_state}</small>
                <div style={{ fontSize: "0.75rem", color: "#666" }}>{new Date(m.created_at).toLocaleString()}</div>
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <Button size="small" variant="outline" onClick={() => { setEditId(m.id); setEditContent(m.content); }}>Edit</Button>
                <Button size="small" variant="outline" onClick={() => handleDelete(m.id)}>Delete</Button>
              </div>
            </div>
          </ListItem>
        ))}
      </List>
    </Continue with web index update.Container>
  );
}
