import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  communityService,
  type SupportTicketItem,
} from '../../services/communityService';

export const SupportTicketsPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();

  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState<Record<number, string>>({});

  // Create ticket form
  const [category, setCategory] = useState('Order Issue');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const rows = await communityService.listMyTickets();
      setTickets(rows);
    } catch {
      showToast('Unable to load support tickets.', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadTickets();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated]);

  if (!isAuthenticated || !user) {
    return (
      <div className="container py-5" style={{ minHeight: '60vh' }}>
        <div className="card shadow-sm border-0 p-4 mx-auto text-center" style={{ maxWidth: '520px' }}>
          <h1 className="h4 mb-2">Support Tickets</h1>
          <p className="text-muted mb-3">Sign in to view or open customer support tickets.</p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/login" className="btn btn-primary">Sign In</Link>
            <Link to="/contact" className="btn btn-outline-secondary">Guest Contact Form</Link>
          </div>
        </div>
      </div>
    );
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await communityService.createTicket({
        requester_name: user.name,
        requester_email: user.email,
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      setSubject('');
      setMessage('');
      showToast('Support ticket submitted!', 'success');
      await loadTickets();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to create ticket.', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (ticketId: number) => {
    const text = (replyText[ticketId] || '').trim();
    if (!text) return;
    try {
      await communityService.replyToTicket(ticketId, text);
      setReplyText((prev) => ({ ...prev, [ticketId]: '' }));
      await loadTickets();
      showToast('Reply added.', 'success');
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Reply failed.', 'danger');
    }
  };

  return (
    <div className="container py-5" style={{ minHeight: '70vh' }}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0">My Support Tickets</h1>
        <Link to="/profile" className="btn btn-outline-secondary btn-sm">Back to Profile</Link>
      </div>

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card shadow-sm border-0 p-4">
            <h2 className="h5 mb-3">Open New Ticket</h2>
            <form onSubmit={handleCreate}>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Category</label>
                <select
                  className="form-select form-select-sm"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option>Order Issue</option>
                  <option>Payment Verification</option>
                  <option>Return &amp; Refund</option>
                  <option>Seller Support</option>
                  <option>General Support</option>
                </select>
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Subject</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  required
                  minLength={3}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Message</label>
                <textarea
                  className="form-control form-control-sm"
                  rows={4}
                  required
                  minLength={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm w-100" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Create Support Ticket'}
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-8">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="card shadow-sm border-0 p-4 text-center text-muted">
              No support tickets created yet.
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {tickets.map((t) => (
                <div key={t.id} className="card shadow-sm border-0 p-4">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div>
                      <span className="badge bg-light text-dark border me-2">{t.ticket_number}</span>
                      <span className="badge bg-secondary me-2">{t.category}</span>
                      <strong className="d-block mt-1">{t.subject}</strong>
                    </div>
                    <span className={`badge ${t.status === 'resolved' || t.status === 'closed' ? 'bg-success' : 'bg-warning text-dark'}`}>
                      {t.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>

                  <div className="bg-light rounded p-3 mb-3 d-flex flex-column gap-2">
                    {t.messages.map((m) => (
                      <div key={m.id} className="small">
                        <strong className="text-capitalize">{m.sender_role}:</strong> {m.message}
                      </div>
                    ))}
                  </div>

                  {t.status !== 'closed' && (
                    <div className="input-group input-group-sm">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Write a follow-up reply..."
                        value={replyText[t.id] || ''}
                        onChange={(e) => setReplyText((p) => ({ ...p, [t.id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="btn btn-outline-primary"
                        onClick={() => handleReply(t.id)}
                      >
                        Send Reply
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SupportTicketsPage;
