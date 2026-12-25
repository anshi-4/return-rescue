import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { AlertTriangle, Camera, Trash2 } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import ReasonPicker from '../../components/second-life/ReasonPicker';
import { ErrorState, LoadingState } from '../../components/second-life/FeedbackStates';
import { getOrderRequest } from '../../services/orderService';
import { createReturnRequest, uploadReturnImageRequest } from '../../services/returnService';
import { extractApiError } from '../../services/apiClient';
import { formatInrFromPaise, formatUtcToIst } from '../../utils/formatters';

const MAX_IMAGES = 3;

const CONDITIONS = [
  { value: 'UNOPENED', label: 'Unopened / sealed' },
  { value: 'UNUSED_OPENED', label: 'Unused, opened box' },
  { value: 'LIGHTLY_USED', label: 'Lightly used' },
  { value: 'DAMAGED_FIXABLE', label: 'Damaged, looks fixable' },
  { value: 'DAMAGED_UNUSABLE', label: 'Damaged, unusable' },
  { value: 'DEFECTIVE', label: 'Defective / not working' },
  { value: 'UNKNOWN', label: 'Not sure' },
];

const SAFETY_OPTIONS = [
  { key: 'SMOKE', label: 'Smoke' },
  { key: 'BURNING_SMELL', label: 'Burning smell' },
  { key: 'OVERHEATING', label: 'Overheating' },
  { key: 'SWOLLEN_BATTERY', label: 'Swollen battery' },
  { key: 'LIQUID_NEAR_ELECTRICALS', label: 'Liquid near electricals' },
];

function buildInitialAnswers() {
  return {
    receivedSize: '',
    requestedSize: '',
    tagsAttached: true,
    turnsOn: false,
    troubleshootingAttempted: false,
    issueStarted: '',
    damageSeverity: 'MINOR',
    packagingCondition: 'INTACT',
    isFixable: true,
    mismatchDetail: '',
    opened: false,
    originalPackaging: true,
    missingPartsList: '',
    details: '',
  };
}

export default function RequestReturnPage() {
  const { orderItemId } = useParams();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('orderId') || '';
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(Boolean(orderId));
  const [reason, setReason] = useState('WRONG_SIZE_OR_VARIANT');
  const [reportedCondition, setReportedCondition] = useState('UNUSED_OPENED');
  const [description, setDescription] = useState('');
  const [answers, setAnswers] = useState(buildInitialAnswers);
  const [safetyFlags, setSafetyFlags] = useState([]);
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    (async () => {
      try {
        const fetched = await getOrderRequest(orderId);
        if (active) setOrder(fetched);
      } catch (err) {
        if (active) setErrorMessage(extractApiError(err));
      } finally {
        if (active) setLoadingOrder(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [orderId]);

  const orderItem = order?.items?.find((item) => String(item._id) === String(orderItemId));

  const toggleSafetyFlag = (flag) => {
    setSafetyFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage('');
    if (images.length >= MAX_IMAGES) {
      setErrorMessage(`You can attach at most ${MAX_IMAGES} optional photos.`);
      return;
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMessage('Only JPG, PNG, and WebP images are allowed.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('Each photo must be 5 MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      const uploaded = await uploadReturnImageRequest(file);
      setImages((prev) => [...prev, uploaded]);
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (publicId) => {
    setImages((prev) => prev.filter((img) => img.publicId !== publicId));
  };

  const buildReasonPayload = () => {
    switch (reason) {
      case 'WRONG_SIZE_OR_VARIANT':
        return {
          receivedSize: answers.receivedSize.trim(),
          requestedSize: answers.requestedSize.trim(),
          tagsAttached: answers.tagsAttached,
        };
      case 'NOT_WORKING':
        return {
          turnsOn: answers.turnsOn,
          troubleshootingAttempted: answers.troubleshootingAttempted,
          issueStarted: answers.issueStarted.trim(),
        };
      case 'DAMAGED':
        return {
          damageSeverity: answers.damageSeverity,
          packagingCondition: answers.packagingCondition,
          isFixable: answers.isFixable,
        };
      case 'NOT_AS_DESCRIBED':
        return {
          mismatchDetail: answers.mismatchDetail.trim(),
          opened: answers.opened,
        };
      case 'NO_LONGER_NEEDED':
        return {
          opened: answers.opened,
          originalPackaging: answers.originalPackaging,
        };
      case 'MISSING_PARTS':
        return {
          missingPartsList: answers.missingPartsList.trim(),
          packagingCondition: answers.packagingCondition,
        };
      case 'OTHER':
        return { details: answers.details.trim() };
      default:
        return {};
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!orderId || !orderItemId) {
      setErrorMessage('Please select an order item from My Orders first.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await createReturnRequest({
        orderId,
        orderItemId,
        reason,
        description: description.trim(),
        answers: buildReasonPayload(),
        reportedCondition,
        safetyFlags,
        images,
      });
      navigate(`/buyer/returns/${data.return._id}`, { replace: true });
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingOrder) {
    return <LoadingState title="Loading order item…" description="Checking delivery date and eligibility rules." />;
  }

  return (
    <div>
      <PageHeader
        badgeLabel="Screen 4 · Return Intake"
        title="Request a Return"
        description="Choose a reason, answer the follow-up questions, complete the safety check, and optionally attach up to 3 photos."
      />

      {!orderId || !orderItemId ? (
        <div className="tag-card mb-6 rounded-lg border-2 border-ochre bg-ochre-soft/60 p-5 text-sm text-ink">
          <p className="font-semibold">Select an order item first</p>
          <p className="mt-1 text-xs text-ink-secondary">
            Open <strong>My Orders</strong> and click <strong>Request Return</strong> on the item
            you want to return.
          </p>
          <Link
            to="/buyer/orders"
            className="mt-3 inline-flex rounded-sm border-2 border-forest bg-forest px-4 py-2 text-xs font-semibold text-surface hover:bg-forest-hover"
          >
            Go to My Orders
          </Link>
        </div>
      ) : null}

      {orderItem ? (
        <div className="tag-card mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink bg-paper-deep px-4 py-3 sm:px-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              {order.orderNumber} {order.isDemo ? '· DEMO' : ''}
            </p>
            <p className="font-display text-lg font-semibold text-ink">
              {orderItem.productNameSnapshot}
            </p>
            <p className="font-mono text-xs text-ink-secondary">
              Full quantity: {orderItem.quantity} × {formatInrFromPaise(orderItem.unitPricePaise)}
            </p>
          </div>
          <div className="text-right font-mono text-xs text-ink-secondary">
            {orderItem.eligibilityPreview?.windowEndsAt
              ? `Window ends: ${formatUtcToIst(orderItem.eligibilityPreview.windowEndsAt)}`
              : 'No delivery date (window not started)'}
          </div>
        </div>
      ) : null}

      {errorMessage ? (
        <div className="mb-5">
          <ErrorState code="RETURN_FORM_ERROR" title="Could not submit return" message={errorMessage} />
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
        {/* 1. Reason Picker */}
        <section>
          <h2 className="mb-3 font-display text-xl font-semibold text-ink">1. Select Return Reason</h2>
          <ReasonPicker value={reason} onChange={setReason} />
        </section>

        {/* 2. Conditional Follow-Up Questions for ALL 7 Reasons */}
        <section className="tag-card rounded-lg border-2 border-border bg-surface p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-ink">
            2. Follow-Up Questions
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Questions change automatically based on the reason you picked.
          </p>

          <div className="mt-4 space-y-4">
            {reason === 'WRONG_SIZE_OR_VARIANT' ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                    Received Size / Variant *
                  </label>
                  <input
                    type="text"
                    required
                    value={answers.receivedSize}
                    onChange={(e) => setAnswers((a) => ({ ...a, receivedSize: e.target.value }))}
                    placeholder="e.g. Medium / Blue"
                    className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                    Requested Size / Variant *
                  </label>
                  <input
                    type="text"
                    required
                    value={answers.requestedSize}
                    onChange={(e) => setAnswers((a) => ({ ...a, requestedSize: e.target.value }))}
                    placeholder="e.g. Large / Blue"
                    className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-sm text-ink sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={answers.tagsAttached}
                    onChange={(e) => setAnswers((a) => ({ ...a, tagsAttached: e.target.checked }))}
                    className="h-4 w-4 accent-forest"
                  />
                  Original tags are still attached
                </label>
              </div>
            ) : null}

            {reason === 'NOT_WORKING' ? (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={answers.turnsOn}
                    onChange={(e) => setAnswers((a) => ({ ...a, turnsOn: e.target.checked }))}
                    className="h-4 w-4 accent-forest"
                  />
                  Does the product turn on?
                </label>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={answers.troubleshootingAttempted}
                    onChange={(e) =>
                      setAnswers((a) => ({ ...a, troubleshootingAttempted: e.target.checked }))
                    }
                    className="h-4 w-4 accent-forest"
                  />
                  Have you already tried basic troubleshooting?
                </label>
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                    When did the issue start? (Optional)
                  </label>
                  <input
                    type="text"
                    value={answers.issueStarted}
                    onChange={(e) => setAnswers((a) => ({ ...a, issueStarted: e.target.value }))}
                    placeholder="e.g. Out of the box / after 2 days"
                    className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  />
                </div>
              </div>
            ) : null}

            {reason === 'DAMAGED' ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                    Damage Severity *
                  </label>
                  <select
                    value={answers.damageSeverity}
                    onChange={(e) => setAnswers((a) => ({ ...a, damageSeverity: e.target.value }))}
                    className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  >
                    <option value="MINOR">Minor (cosmetic / small dent)</option>
                    <option value="MODERATE">Moderate (part broken / fixable)</option>
                    <option value="SEVERE">Severe (shattered / unusable)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                    Packaging Condition *
                  </label>
                  <select
                    value={answers.packagingCondition}
                    onChange={(e) =>
                      setAnswers((a) => ({ ...a, packagingCondition: e.target.value }))
                    }
                    className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  >
                    <option value="INTACT">Intact</option>
                    <option value="DAMAGED">Damaged</option>
                    <option value="MISSING">Missing</option>
                  </select>
                </div>
                <label className="inline-flex items-center gap-2 text-sm text-ink sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={Boolean(answers.isFixable)}
                    onChange={(e) => setAnswers((a) => ({ ...a, isFixable: e.target.checked }))}
                    className="h-4 w-4 accent-forest"
                  />
                  The damage looks potentially fixable
                </label>
              </div>
            ) : null}

            {reason === 'NOT_AS_DESCRIBED' ? (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                    What differed from the listing? *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={answers.mismatchDetail}
                    onChange={(e) => setAnswers((a) => ({ ...a, mismatchDetail: e.target.value }))}
                    placeholder="e.g. Colour was dark green instead of beige"
                    className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={answers.opened}
                    onChange={(e) => setAnswers((a) => ({ ...a, opened: e.target.checked }))}
                    className="h-4 w-4 accent-forest"
                  />
                  Package has been opened
                </label>
              </div>
            ) : null}

            {reason === 'NO_LONGER_NEEDED' ? (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={answers.opened}
                    onChange={(e) => setAnswers((a) => ({ ...a, opened: e.target.checked }))}
                    className="h-4 w-4 accent-forest"
                  />
                  Package has been opened
                </label>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={answers.originalPackaging}
                    onChange={(e) =>
                      setAnswers((a) => ({ ...a, originalPackaging: e.target.checked }))
                    }
                    className="h-4 w-4 accent-forest"
                  />
                  Original packaging is available
                </label>
              </div>
            ) : null}

            {reason === 'MISSING_PARTS' ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                    Which parts or accessories are missing? *
                  </label>
                  <input
                    type="text"
                    required
                    value={answers.missingPartsList}
                    onChange={(e) =>
                      setAnswers((a) => ({ ...a, missingPartsList: e.target.value }))
                    }
                    placeholder="e.g. Charging cable and user manual"
                    className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                    Packaging Condition *
                  </label>
                  <select
                    value={answers.packagingCondition}
                    onChange={(e) =>
                      setAnswers((a) => ({ ...a, packagingCondition: e.target.value }))
                    }
                    className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                  >
                    <option value="INTACT">Intact</option>
                    <option value="DAMAGED">Damaged</option>
                    <option value="MISSING">Missing</option>
                  </select>
                </div>
              </div>
            ) : null}

            {reason === 'OTHER' ? (
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                  Please share details *
                </label>
                <textarea
                  rows={3}
                  required
                  value={answers.details}
                  onChange={(e) => setAnswers((a) => ({ ...a, details: e.target.value }))}
                  placeholder="Tell us what happened..."
                  className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                />
              </div>
            ) : null}

            <div className="tag-perforation pt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                  Reported Item Condition
                </label>
                <select
                  value={reportedCondition}
                  onChange={(e) => setReportedCondition(e.target.value)}
                  className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                >
                  {CONDITIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                  Extra Note (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Anything else the seller should know"
                  className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 3. Safety Check */}
        <section className="tag-card rounded-lg border-2 border-terracotta bg-terracotta-soft/70 p-5 sm:p-6">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
            <div className="w-full">
              <h2 className="font-display text-lg font-semibold text-ink">
                3. Safety Check (Check any that apply)
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                If any hazard is present, Return Rescue will <strong>never</strong> suggest
                troubleshooting and will route straight to seller safety review.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {SAFETY_OPTIONS.map((item) => {
                  const active = safetyFlags.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleSafetyFlag(item.key)}
                      aria-pressed={active}
                      className={`rounded-sm border-2 px-3 py-1.5 font-mono text-xs font-semibold transition ${
                        active
                          ? 'border-terracotta bg-terracotta text-surface'
                          : 'border-terracotta/40 bg-surface text-terracotta hover:bg-terracotta-soft'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Optional Photos (images[], max 3) */}
        <section className="tag-card rounded-lg border-2 border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                4. Product Photos (Optional · max 3)
              </h2>
              <p className="text-xs text-ink-muted">
                JPG, PNG, or WebP up to 5 MB each. Uploaded securely through our backend to
                Cloudinary.
              </p>
            </div>
            <span className="font-mono text-xs text-ink-secondary">
              {images.length}/{MAX_IMAGES} attached
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            {images.map((img) => (
              <div
                key={img.publicId}
                className="relative h-24 w-24 overflow-hidden rounded-sm border-2 border-ink bg-canvas"
              >
                <img src={img.url} alt="Uploaded return evidence" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeImage(img.publicId)}
                  aria-label="Remove photo"
                  className="absolute right-1 top-1 rounded-sm bg-ink/85 p-1 text-surface hover:bg-terracotta"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {images.length < MAX_IMAGES ? (
              <label className="flex h-24 w-36 cursor-pointer flex-col items-center justify-center rounded-sm border-2 border-dashed border-border-strong bg-canvas px-3 text-center transition hover:border-forest">
                <Camera className="mb-1 h-5 w-5 text-forest" />
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
                  {uploading ? 'Uploading…' : 'Add Photo'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            ) : null}
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={submitting || uploading || !orderId || !orderItemId}
            className="rounded-sm border-2 border-forest bg-forest px-6 py-2.5 text-sm font-semibold text-surface transition hover:bg-forest-hover disabled:opacity-60"
          >
            {submitting ? 'Submitting Return…' : 'Submit Return Request'}
          </button>
          <Link
            to="/buyer/orders"
            className="rounded-sm border border-border bg-surface px-5 py-2.5 text-sm font-medium text-ink hover:bg-muted"
          >
            Back to My Orders
          </Link>
        </div>
      </form>
    </div>
  );
}
