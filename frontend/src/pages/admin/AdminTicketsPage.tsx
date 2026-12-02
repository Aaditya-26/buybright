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
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState<Record<number, string>>({});

  const load = async () => {
    setLoading(true);
    try {
      const data = await communityService.adminListTickets(statusFilter || undefined);
      setTickets(data);
    } catch {
      showToast('Failed to load support tickets.', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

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
    <AdminLayout
      title="Customer Support Tickets"
      subtitle="Respond to customer inquiries, assign status updates, and resolve open issues"
    >
      <div className="bb-filter-pills">
        {['', 'open', 'in_progress', 'resolved', 'closed'].map((st) => (
          <button
            key={st || 'all'}
            type="button"
            className={statusFilter === st ? 'is-active' : ''}
            onClick={() => setStatusFilter(st)}
          >
            {st ? st.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'All Tickets'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : tickets.length === 0 ? (
        <div className="bb-admin-card">
          <div className="card-pad text-center text-muted py-5">
            No support tickets match the current filter.
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {tickets.map((t) => (
            <div key={t.id} className="bb-admin-card">
              <div className="card-head flex-wrap">
                <div>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className="bb-pill is-info">{t.ticket_number}</span>
                    <span className="bb-pill is-neutral">{t.category}</span>
                    <span className="small text-muted">
                      {new Date(t.created_at).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                  <h3>{t.subject}</h3>
                  <div className="card-subtitle mt-1">
                    {t.requester_name} ({t.requester_email})
                  </div>
                </div>

                <select
                  className="form-select form-select-sm fw-semibold"
                  style={{ width: '170px', borderRadius: '10px' }}
                  value={t.status}
                  onChange={(e) =>
                    handleStatusChange(
                      t.id,
                      e.target.value as 'open' | 'in_progress' | 'resolved' | 'closed'
                    )
                  }
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div className="card-pad">
                <div className="bb-ticket-thread mb-3">
                  {t.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`msg-bubble ${m.sender_role === 'admin' ? 'from-admin' : 'from-user'}`}
                    >
                      <div className="msg-role">{m.sender_role}</div>
                      <div>{m.message}</div>
                    </div>
                  ))}
                </div>

                <div className="input-group input-group-sm">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Write an official admin response..."
                    value={replyText[t.id] || ''}
                    onChange={(e) => setReplyText((p) => ({ ...p, [t.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="btn btn-dark px-3"
                    onClick={() => handleReply(t.id)}
                  >
                    <i className="fa-solid fa-paper-plane me-1" /> Send Reply
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminTicketsPage;
