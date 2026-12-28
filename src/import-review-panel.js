import { engine } from './engine.js';
import {
  createImportBatch,
  analyzeImportBatch,
  correctImportFile,
  acceptImportBatch
} from './import-review-service.js';

const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    char =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[char]
  );

const root = () => document.querySelector('#app');

const reviewFieldLabels = {
  rfiNumber: 'RFI Number',
  question: 'Question',
  response: 'Response',
  responsibleParty: 'Ball in Court',
  dueDate: 'Due Date',
  submittalNumber: 'Submittal Number',
  revision: 'Revision',
  title: 'Title',
  status: 'Status',
  ballInCourt: 'Ball in Court',
  ballInCourtCompany: 'Ball in Court Company',
  responsibleContractor: 'Responsible Contractor',
  workflowDueDate: 'Due Date',
  finalDueDate: 'Final Due Date',
  workflowStep: 'Workflow Step',
  description: 'Description'
};

const reviewValue = (record, field) =>
  String(record?.normalized?.[field] || '').trim() || 'Not reported';

const reviewIdentity = record =>
  record?.normalized?.rfiNumber ||
  record?.normalized?.submittalNumber ||
  record?.normalized?.activityId ||
  record?.recordId ||
  'Record';

const reviewRecord = record => `
  <div class="next-import-review-record">
    <strong>${esc(reviewIdentity(record))}</strong>

    <span>
      ${esc(record?.normalized?.title || record?.normalized?.name || '')}
    </span>

    <small>
      ${esc(
        [
          record?.normalized?.status,
          record?.normalized?.revision
            ? `Rev ${record.normalized.revision}`
            : '',
          record?.normalized?.responsibleContractor
        ]
          .filter(Boolean)
          .join(' · ')
      )}
    </small>
  </div>
`;

export function openImportReview({
  projectId = 'bedford',
  libraryId = '',
  onAccepted = () => {}
} = {}) {
  const input = document.createElement('input');

  input.type = 'file';
  input.multiple = true;
  input.accept =
    '.pdf,.docx,.xls,.xlsx,.txt,.md,.csv,.json,.html,.htm,.xml,.log';
  input.hidden = true;

  document.body.append(input);

  const modal = document.createElement('div');

  modal.className = 'next-import-modal';

  modal.innerHTML = `
    <div class="next-import-dialog">
      <button class="next-close" data-close>Close</button>

      <p class="eyebrow">Project ingestion</p>

      <h1>Import project information</h1>

      <p class="next-muted">
        Sources remain preserved and will be reviewed before entering
        project knowledge.
      </p>

      <button class="next-import" data-choose>
        Choose files
      </button>

      <div data-import-content>
        <p class="next-muted">
          Supported: PDF, DOCX, XLS/XLSX, CSV, TXT, Markdown, JSON,
          HTML, XML, LOG.
        </p>
      </div>
    </div>
  `;

  root().append(modal);

  let batch = null;

  const content = modal.querySelector('[data-import-content]');

  const close = () => {
    input.remove();
    modal.remove();
  };

  modal.addEventListener('click', async event => {
    if (event.target.closest('[data-close]')) {
      return close();
    }

    if (event.target.closest('[data-choose]')) {
      return input.click();
    }

    const type = event.target.closest('[data-type]');

    if (type && batch) {
      correctImportFile(batch, type.dataset.fileId, {
        documentType: type.dataset.type
      });

      renderReview();
    }

    if (event.target.closest('[data-destination]')) {
      const button = event.target.closest('[data-destination]');

      if (batch) {
        correctImportFile(batch, button.dataset.fileId, {
          destination: button.dataset.destination
        });

        renderReview();
      }
    }

    if (event.target.closest('[data-accept]') && batch) {
      const button = event.target.closest('[data-accept]');

      button.disabled = true;
      button.textContent = 'Accepting…';

      try {
        await acceptImportBatch(batch, {
          engine,

          onProgress: progress => {
            content.querySelector(
              '[data-progress]'
            ).textContent = `${progress.stage || 'Processing'} ${
              progress.current || ''
            }/${progress.total || ''}`;
          }
        });

        onAccepted();
        close();
      } catch (error) {
        content.querySelector('[data-error]').textContent = error.message;
        button.disabled = false;
      }
    }
  });

  const renderReview = () => {
    content.innerHTML = `
      <p class="eyebrow">
        Import review · ${batch.files.length}
        source${batch.files.length === 1 ? '' : 's'}
      </p>

      <div class="next-import-files">
        ${batch.files
          .map(item => {
            const reconciliation = item.structured?.reconciliation;
            const summary = reconciliation?.summary;

            const changed =
              reconciliation?.records?.filter(
                record => record.reconciliation?.status === 'changed'
              ) || [];

            const added =
              reconciliation?.records?.filter(
                record => record.reconciliation?.status === 'new'
              ) || [];

            const unchanged =
              reconciliation?.records?.filter(
                record => record.reconciliation?.status === 'unchanged'
              ) || [];

            const absent = reconciliation?.possiblyRemoved || [];

            const changes = record =>
              (record.reconciliation?.changedFields || [])
                .map(
                  change => `
                    <div class="next-import-change">
                      <strong>
                        ${esc(
                          reviewFieldLabels[change.field] || change.field
                        )}
                      </strong>

                      <span>
                        Previous:
                        ${esc(
                          reviewValue(
                            {
                              normalized: {
                                [change.field]: change.current
                              }
                            },
                            change.field
                          )
                        )}
                      </span>

                      <span>
                        New:
                        ${esc(
                          reviewValue(
                            {
                              normalized: {
                                [change.field]: change.imported
                              }
                            },
                            change.field
                          )
                        )}
                      </span>
                    </div>
                  `
                )
                .join('');

            /*
             * Only render category detail sections when records
             * actually exist in that category.
             *
             * Zero counts remain visible in the summary above.
             */

            const newSection =
              summary?.new > 0
                ? `
                  <details open>
                    <summary>
                      New (${summary.new})
                    </summary>

                    ${added.map(reviewRecord).join('')}
                  </details>
                `
                : '';

            const changedSection =
              summary?.changed > 0
                ? `
                  <details open>
                    <summary>
                      Changed (${summary.changed})
                    </summary>

                    ${changed
                      .map(
                        record =>
                          `${reviewRecord(record)}${changes(record)}`
                      )
                      .join('')}
                  </details>
                `
                : '';

            const unchangedSection =
              summary?.unchanged > 0
                ? `
                  <details>
                    <summary>
                      Unchanged (${summary.unchanged})
                    </summary>

                    ${unchanged.map(reviewRecord).join('')}
                  </details>
                `
                : '';

            const absentSection =
              summary?.possiblyRemoved > 0
                ? `
                  <details>
                    <summary>
                      Not in this source (${summary.possiblyRemoved})
                    </summary>

                    <p class="next-muted">
                      These existing project records were not present
                      in this import. Accepting this update will
                      preserve them.
                    </p>

                    ${absent.map(reviewRecord).join('')}
                  </details>
                `
                : '';

            return `
              <article>
                <strong>
                  ${esc(item.name)}
                </strong>
                ${item.error ? `<p class="next-error">Extraction failed: ${esc(item.error)}</p>` : ''}
                ${item.structured?.rejectedRows ? `<p class="next-error">${item.structured.rejectedRows} record(s) require review and will not be added as authoritative records. Check duplicate or missing identifiers.</p><details><summary>Records requiring identity review</summary>${(item.structured.records || []).filter(record => record.reviewState !== 'ready').map(record => `<p>${esc(reviewIdentity(record))} · ${esc(record.normalized?.title || '')} — ${esc(record.reviewReason || 'Missing identifier')}</p>`).join('')}</details>` : ''}
                ${item.workbookCandidates?.length > 1 ? `<small>${item.workbookCandidates.length} structured worksheets detected; selected: ${esc(item.workbook?.sheetName || 'none')}. Other sheets are not yet converted into records.</small>` : ''}

                <span>
                  Detected:
                  ${esc(
                    item.classification?.detectedType || 'Unresolved'
                  )}
                </span>

                ${
                  summary
                    ? `
                      <b>
                        ${
                          summary.new +
                          summary.changed +
                          summary.unchanged
                        }
                        records in this source
                      </b>

                      <div class="next-import-summary">
                        <span>
                          ${summary.new} New
                        </span>

                        <span>
                          ${summary.changed} Changed
                        </span>

                        <span>
                          ${summary.unchanged} Unchanged
                        </span>

                        <span>
                          ${summary.possiblyRemoved}
                          Not in this source
                        </span>
                      </div>

                      ${newSection}
                      ${changedSection}
                      ${unchangedSection}
                      ${absentSection}
                    `
                    : ''
                }

                <small>
                  ${
                    item.duplicate
                      ? 'Exact duplicate warning'
                      : `${
                          item.preview?.sectionCount || 0
                        } indexed sections · source preserved`
                  }
                </small>

                <div>
                  <button
                    data-file-id="${item.id}"
                    data-type="submittal"
                  >
                    Submittal Register
                  </button>

                  <button
                    data-file-id="${item.id}"
                    data-type="RFI"
                  >
                    RFI Log
                  </button>

                  <button
                    data-file-id="${item.id}"
                    data-type="report"
                  >
                    General Report
                  </button>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>

      <p data-progress class="next-muted">
        Ready for review
      </p>

      <p data-error class="next-error"></p>

      <button
        class="next-import"
        data-accept
        ${
          batch.files.some(item => item.status === 'error')
            ? 'disabled'
            : ''
        }
      >
        Accept project update
      </button>
    `;
  };

  input.addEventListener('change', async () => {
    if (!input.files.length) {
      return;
    }

    content.innerHTML = `
      <p data-progress>
        Analyzing project information…
      </p>
    `;

    batch = createImportBatch({
      projectId,
      libraryId,
      files: [...input.files],
      sourceSystem: 'User import'
    });

    try {
      const existing = await engine.documents(libraryId);

      await analyzeImportBatch(batch, {
        existingDocuments: existing,

        onProgress: progress => {
          const target = content.querySelector('[data-progress]');

          if (target) {
            target.textContent = `${progress.stage || 'Analyzing'} ${
              progress.current || ''
            }/${progress.total || ''}`;
          }
        }
      });

      renderReview();
    } catch (error) {
      content.innerHTML = `
        <p class="next-error">
          ${esc(error.message)}
        </p>
      `;
    }
  });

  return {
    batch: () => batch,
    close
  };
}