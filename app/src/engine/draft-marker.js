// A prepared-draft marker (D-058): written by the Rovo action prepare-student-update-draft after a counsellor confirms.
// It holds NO student text: the draft itself is always rebuilt by code from the pack's templates when the counsellor
// opens the Student update tab. The marker only records that a draft was prepared, when, and a hash of the English text.
// Nothing here is shown to a student, and a marker never publishes anything.
export const DRAFT_PROPERTY = 'proofpass.draftUpdate';
const KEYS = ['schema', 'requestKey', 'preparedAt', 'textHash', 'via', 'label'];
const REQUEST_KEY = /^[A-Z][A-Z0-9_]{1,9}-[1-9][0-9]{0,8}$/;

export const buildDraftMarker = ({ requestKey, preparedAt, textHash, sample }) => ({
  schema: 1, requestKey, preparedAt, textHash, via: 'rovo-agent', label: sample ? 'SAMPLE DATA' : null,
});

// Returns the marker when it is well formed and belongs to this request, otherwise null (never throws).
export const readDraftMarker = (value, requestKey) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (Object.keys(value).some((k) => !KEYS.includes(k))) return null;
  if (value.schema !== 1 || value.requestKey !== requestKey || !REQUEST_KEY.test(requestKey)) return null;
  if (typeof value.preparedAt !== 'string' || Number.isNaN(Date.parse(value.preparedAt))) return null;
  if (typeof value.textHash !== 'string' || !/^[0-9a-f]{8,64}$/.test(value.textHash)) return null;
  if (value.via !== 'rovo-agent' || ![null, 'SAMPLE DATA'].includes(value.label ?? null)) return null;
  return value;
};
