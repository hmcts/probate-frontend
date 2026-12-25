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
        ctx.executorFullName = ctx.list?.[ctx.index] ? ctx.list[ctx.index].fullName : '';
        const removeExecutorSubmitted = Object.prototype.hasOwnProperty.call(req.body || {}, 'removeExecutor');
        if (req.method === 'GET' || !removeExecutorSubmitted) {
            delete ctx.removeExecutor;
        }

        if (req.method === 'POST' && req.body.removeExecutor === 'optionYes' && this.isRemovableAdditionalExecutor(ctx)) {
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
        if (!this.isRemovableAdditionalExecutor(ctx)) {
            const invalidExecutorError = FieldError('removeExecutor', 'invalidExecutor', this.resourcePath,
                this.generateContent(ctx, formdata, language), language);
            return [false, [invalidExecutorError]];
        }
        return [true, []];
    }

    handlePost(ctx, errors) {
        if (ctx.removeExecutor === 'optionYes') {
            ctx.list.splice(ctx.index, 1);
        }
        ctx.executorsNumber = ctx.list.length;
        return [ctx, errors];
    }

    isRemovableAdditionalExecutor(ctx) {
        const index = Number.parseInt(ctx.index, 10);
        return Number.isInteger(index) && index > 0 && index < ctx.list.length;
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
        delete ctx.executorFullName;
        delete ctx.removeExecutor;
        return [ctx, formdata];
    }
}

module.exports = RemoveExecutor;
