'use strict';

const {get} = require('lodash');

    class AssetsOutsideAnswerResolver {
        static normalise(answer) {
            if (answer === true) {
                return 'optionYes';
            }
            if (answer === false) {
                return 'optionNo';
            }
            return answer ?? null;
        }

        static resolve(formdata) {
            const assetsAnswer = this.normalise(get(formdata, 'assets.assetsoverseas'));
            if (assetsAnswer !== null) {
                return assetsAnswer;
            }

            const ihtAnswer = this.normalise(get(formdata, 'iht.assetsOutside'));
            if (ihtAnswer !== null) {
                return ihtAnswer;
            }

            return null;
        }

        static hasAssetsOutside(formdata) {
            return this.resolve(formdata) === 'optionYes';
        }
    }
module.exports = AssetsOutsideAnswerResolver;
