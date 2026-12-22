'use strict';

const ValidationStep = require('app/core/steps/ValidationStep');
const ContainsUrl = require('app/utils/ContainsUrl');
const FieldError = require("../../../../components/error");

class DeceasedName extends ValidationStep {

    static getUrl() {
        return '/deceased-name';
    }

    handlePost(ctx, errors, formdata, session) {
        const pageContent = this.generateContent({}, {}, session.language);
        const addPageError = (field, type) =>
            errors.push(FieldError(field, type, this.resourcePath, pageContent, session.language));

        ['firstName', 'lastName'].forEach((field) => {
            const nameField = ctx[field];
            if (!nameField) {
                return;
            }

            if (nameField.length < 2) {
                addPageError(field, 'minLength');
            } else if (nameField.length > 100) {
                addPageError(field, 'maxLength');
            }

            if (ContainsUrl(nameField)) {
                addPageError(field, 'invalid');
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
