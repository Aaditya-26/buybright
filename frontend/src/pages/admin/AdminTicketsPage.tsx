import React, { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import {
  communityService,
  type SupportTicketItem,
} from '../../services/communityService';
import { AdminLayout } from './AdminLayout';

export const AdminTicketsPage: React.FC = () => {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState<Record<number, string>>({});

  const load = async () => {
    setLoading(true);
    try {
      const data = await communityService.adminListTickets();
      setTickets(data);
    } catch {
      showToast('Failed to load support tickets.', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleStatusChange = async (
    ticketId: number,
    newStatus: 'open' | 'in_progress' | 'resolved' | 'closed'
  ) => {
    try {
      await communityService.adminUpdateTicketStatus(ticketId, newStatus);
      showToast('Ticket status updated.', 'success');
      await load();
    } catch {
      showToast('Status update failed.', 'danger');
    }
  };

  const handleReply = async (ticketId: number) => {
    const msg = (replyText[ticketId] || '').trim();
    if (!msg) return;
    try {
      await communityService.replyToTicket(ticketId, msg);
      setReplyText((prev) => ({ ...prev, [ticketId]: '' }));
      showToast('Reply sent.', 'success');
      await load();
    } catch {
      showToast('Reply failed.', 'danger');
    }
  };

  return (
    <AdminLayout title="Support Tickets">
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-dark" role="status" />
        </div>
      ) : tickets.length === 0 ? (
        <div className="card shadow-sm border-0 p-4 text-center text-muted">
          No customer support tickets yet.
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {tickets.map((t) => (
            <div key={t.id} className="card shadow-sm border-0 p-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                <div>
                  <span className="badge bg-dark me-2">{t.ticket_number}</span>
                  <strong>{t.subject}</strong>
                  <div className="small text-muted">
                    {t.requester_name} ({t.requester_email}) • {t.category}
                  </div>
                </div>
                <select
                  className="form-select form-select-sm"
                  style={{ width: '160px' }}
                  value={t.status}
                  onChange={(e) =>
                    handleStatusChange(
                      t.id,
                      e.target.value as 'open' | 'in_progress' | 'resolved' | 'closed'
                    )
                  }
                >
                  <option value="open">OPEN</option>
                  <option value="in_progress">IN PROGRESS</option>
                  <option value="resolved">RESOLVED</option>
                  <option value="closed">CLOSED</option>
                </select>
              </div>

              <div className="bg-light rounded p-3 mb-3 d-flex flex-column gap-2">
                {t.messages.map((m) => (
                  <div key={m.id} className="small">
                    <strong className="text-capitalize">{m.sender_role}:</strong> {m.message}
                  </div>
                ))}
              </div>

              <div className="input-group input-group-sm">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Write admin response..."
                  value={replyText[t.id] || ''}
                  onChange={(e) => setReplyText((p) => ({ ...p, [t.id]: e.target.value }))}
                />
                <button
                  type="button"
                  className="btn btn-dark"
                  onClick={() => handleReply(t.id)}
                >
                  Send Reply
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminTicketsPage;
