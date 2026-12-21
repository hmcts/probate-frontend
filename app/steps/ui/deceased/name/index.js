'use strict';

const ValidationStep = require('app/core/steps/ValidationStep');
const ContainsUrl = require('app/utils/ContainsUrl');
const FieldError = require("../../../../components/error");

class DeceasedName extends ValidationStep {

    static getUrl() {
        return '/deceased-name';
    }

    handlePost(ctx, errors, formdata, session) {
        const content = this.generateContent({}, {}, session.language);
        const addError = (field, type) =>
            errors.push(FieldError(field, type, this.resourcePath, content, session.language));

        ['firstName', 'lastName'].forEach((field) => {
            const value = ctx[field];
            if (!value) {
                return;
            }

            if (value.length < 2) {
                addError(field, 'minLength');
            } else if (value.length > 100) {
                addError(field, 'maxLength');
            }

            if (ContainsUrl(value)) {
                addError(field, 'invalid');
            }
        });

        return [ctx, errors];
    }

    action(ctx, formdata) {
        super.action(ctx, formdata);
        delete ctx.index;
        return [ctx, formdata];
    }
}

module.exports = DeceasedName;
