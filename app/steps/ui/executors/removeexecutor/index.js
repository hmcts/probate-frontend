'use strict';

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

        if (req.method === 'GET') {
            if (this.isRemovableAdditionalExecutor(ctx)) {
                const confirmation = {
                    selectionKey: this.buildSelectionKey(ctx.validatedIndex, ctx.executorFullName),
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
            const invalidExecutorError = FieldError('removeExecutor', 'invalidExecutor', this.resourcePath,
                this.generateContent(ctx, formdata, language), language);
            return [false, [invalidExecutorError]];
        }
        return [true, []];
    }

    handlePost(ctx, errors, formdata, session) {
        delete session.removeExecutorConfirmation;
        if (ctx.removeExecutor === 'optionYes') {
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

    buildSelectionKey(index, executorFullName) {
        return `${index}:${executorFullName}`;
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
        return [ctx, formdata];
    }
}

module.exports = RemoveExecutor;
