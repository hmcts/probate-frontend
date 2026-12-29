'use strict';

const {randomUUID} = require('crypto');
const ValidationStep = require('app/core/steps/ValidationStep');
const FieldError = require('app/components/error');

class RemoveExecutor extends ValidationStep {

    static getUrl(index = '*') {
        return `/executor-names/remove/${index}`;
    }

    getContextData(req) {
        const ctx = super.getContextData(req);
        ctx.index = req.params[0];
        ctx.validatedIndex = this.parseIndex(ctx.index);
        ctx.executorFullName = this.getExecutorNameFromList(ctx);
        const activeConfirmation = req.session.removeExecutorConfirmation || null;
        const removeExecutorSubmitted = Object.prototype.hasOwnProperty.call(req.body || {}, 'removeExecutor');
        const submittedSelectionKey = req.body?.removeExecutorSelectionKey;

        if (req.session.removeExecutorRecoveryRequired) {
            delete req.session.removeExecutorRecoveryRequired;
            delete req.session.removeExecutorConfirmation;
            delete req.session.removeExecutorPersistBackup;
            if (req.method === 'GET') {
                ctx.redirect = '/dashboard';
                return ctx;
            }
            ctx.showRecoveryRoute = true;
            ctx.hasValidSelection = false;
            ctx.executorFullName = req.session.removeExecutorLastSelectedName || ctx.executorFullName;
            delete req.session.removeExecutorLastSelectedName;
            return ctx;
        }

        if (req.method === 'GET') {
            if (!this.isRemovableAdditionalExecutor(ctx)) {
                delete req.session.removeExecutorConfirmation;
                delete req.session.removeExecutorPersistBackup;
                ctx.redirect = '/executors-named';
                return ctx;
            }
            if (this.isRemovableAdditionalExecutor(ctx)) {
                const confirmation = {
                    selectionKey: this.buildSelectionKey(),
                    index: ctx.validatedIndex,
                    executorFullName: ctx.executorFullName
                };
                req.session.removeExecutorConfirmation = confirmation;
                ctx.removeExecutorSelectionKey = confirmation.selectionKey;
            } else {
                delete req.session.removeExecutorConfirmation;
                ctx.removeExecutorSelectionKey = '';
            }
        } else {
            ctx.removeExecutorSelectionKey = activeConfirmation?.selectionKey || '';
            ctx.hasValidSelection = this.hasValidSelection(activeConfirmation, submittedSelectionKey, ctx);
            if (ctx.hasValidSelection) {
                ctx.executorFullName = activeConfirmation.executorFullName;
            } else if (typeof submittedSelectionKey !== 'undefined') {
                ctx.showRecoveryRoute = true;
                ctx.executorFullName = activeConfirmation?.executorFullName || req.session.removeExecutorLastSelectedName || '';
                delete req.session.removeExecutorConfirmation;
            }
        }

        if (req.method === 'GET' || !removeExecutorSubmitted) {
            delete ctx.removeExecutor;
        }

        // DetectDataChange compares executor counts before handlePost removes the executor.
        if (req.method === 'POST' &&
            req.body.removeExecutor === 'optionYes' &&
            this.isRemovableAdditionalExecutor(ctx) &&
            ctx.hasValidSelection !== false
        ) {
            ctx.executorsNumber = ctx.list.length - 1;
        } else {
            ctx.executorsNumber = ctx.list.length;
        }

        return ctx;
    }

    validate(ctx, formdata, language) {
        const [isValid, errors] = super.validate(ctx, formdata, language);
        if (!isValid) {
            return [isValid, errors];
        }
        if (!this.isRemovableAdditionalExecutor(ctx) || ctx.hasValidSelection === false) {
            if (ctx.hasValidSelection === false) {
                ctx.showRecoveryRoute = true;
            }
            const invalidExecutorError = FieldError('removeExecutor', 'invalidExecutor', this.resourcePath,
                this.generateContent(ctx, formdata, language), language);
            return [false, [invalidExecutorError]];
        }
        return [true, []];
    }

    handlePost(ctx, errors, formdata, session) {
        delete session.removeExecutorConfirmation;
        if (ctx.removeExecutor === 'optionYes') {
            session.removeExecutorPersistBackup = {
                executors: JSON.parse(JSON.stringify(formdata.executors || {})),
                declaration: JSON.parse(JSON.stringify(formdata.declaration || {}))
            };
            session.removeExecutorLastSelectedName = ctx.executorFullName;
            ctx.showRecoveryRoute = true;
            ctx.list = ctx.list.filter((unused, index) => index !== ctx.validatedIndex);
        }
        ctx.executorsNumber = ctx.list.length;
        return [ctx, errors];
    }

    isRemovableAdditionalExecutor(ctx) {
        return Number.isInteger(ctx.validatedIndex) && ctx.validatedIndex > 0 && ctx.validatedIndex < ctx.list.length;
    }

    parseIndex(index) {
        if (typeof index !== 'string' || !/^\d+$/.test(index)) {
            return null;
        }
        const parsedIndex = Number(index);
        return Number.isSafeInteger(parsedIndex) ? parsedIndex : null;
    }

    buildSelectionKey() {
        return randomUUID();
    }

    hasValidSelection(activeConfirmation, submittedSelectionKey, ctx) {
        if (!activeConfirmation || typeof submittedSelectionKey !== 'string' || !submittedSelectionKey.length) {
            return false;
        }
        return submittedSelectionKey === activeConfirmation.selectionKey &&
            activeConfirmation.index === ctx.validatedIndex &&
            activeConfirmation.executorFullName === this.getExecutorNameFromList(ctx);
    }

    getExecutorNameFromList(ctx) {
        return Number.isInteger(ctx.validatedIndex) && ctx.list?.[ctx.validatedIndex] ? ctx.list[ctx.validatedIndex].fullName : '';
    }

    generateFields(language, ctx, errors) {
        const fields = super.generateFields(language, ctx, errors);
        if (fields.executorFullName && errors?.length) {
            errors[0].msg = errors[0].msg.replace('{executorFullName}', fields.executorFullName.value);
        }
        return fields;
    }

    action(ctx, formdata) {
        super.action(ctx, formdata);
        delete ctx.index;
        delete ctx.validatedIndex;
        delete ctx.executorFullName;
        delete ctx.removeExecutor;
        delete ctx.removeExecutorSelectionKey;
        delete ctx.hasValidSelection;
        delete ctx.showRecoveryRoute;
        return [ctx, formdata];
    }

    persistFormData(ccdCaseId, formdata, sessionID, req) {
        return super.persistFormData(ccdCaseId, formdata, sessionID, req).then(result => {
            if (result?.name === 'Error') {
                const backup = req.session.removeExecutorPersistBackup;
                if (backup) {
                    req.session.form.executors = backup.executors;
                    req.session.form.declaration = backup.declaration;
                }
                req.session.removeExecutorRecoveryRequired = true;
            } else {
                delete req.session.removeExecutorPersistBackup;
                delete req.session.removeExecutorLastSelectedName;
                delete req.session.removeExecutorRecoveryRequired;
            }
            return result;
        }).catch(error => {
            const backup = req.session.removeExecutorPersistBackup;
            if (backup) {
                req.session.form.executors = backup.executors;
                req.session.form.declaration = backup.declaration;
            }
            req.session.removeExecutorRecoveryRequired = true;
            throw error;
        });
    }
}

module.exports = RemoveExecutor;
