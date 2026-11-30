'use strict';

const TestWrapper = require('test/util/TestWrapper');
const ExecutorsNames = require('app/steps/ui/executors/names');
const AnyExecutorsDied = require('app/steps/ui/executors/anyexecutorsdied');
const Equality = require('app/steps/ui/equality');
const TaskList = require('app/steps/ui/tasklist');
const testCommonContent = require('test/component/common/testCommonContent.js');
const caseTypes = require('app/utils/CaseTypes');

describe('executors-named', () => {
    let testWrapper, sessionData;
    const expectedNextUrlForExecNames = ExecutorsNames.getUrl();
    const expectedNextUrlForAnyExecutorsDied = AnyExecutorsDied.getUrl();
    const expectedNextUrlForEquality = Equality.getUrl();
    const expectedNextUrlForTaskList = TaskList.getUrl();

    beforeEach(() => {
        testWrapper = new TestWrapper('ExecutorsNamed');
        sessionData = {
            type: caseTypes.GOP,
            ccdCase: {
                state: 'CasePrinted',
                id: 1234567890123456
            },
            applicant: {
                'firstName': 'Bobby',
                'lastName': 'Applicant',
                'nameAsOnTheWill': 'optionYes',
                'isApplying': true,
                'isApplicant': true,
                'fullName': 'Bobby Applicant'
            },
            executors: {
                executorsNumber: 2,
                list: [
                    {
                        'fullName': 'Fred Exec One',
                        'isApplying': false
                    },
                    {
                        'fullName': 'Jeff Exec Two',
                        'isApplying': false
                    }
                ]
            }
        };
    });

    afterEach(async () => {
        await testWrapper.destroy();
    });

    describe('Verify Content, Errors and Redirection', () => {
        testCommonContent.runTest('ExecutorsNamed', null, null, [], false, {type: caseTypes.GOP});

        it('test redirection to names page when selecting yes with multiple executors', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {executorsNamed: 'optionYes'};
                    testWrapper.testRedirect(done, data, expectedNextUrlForExecNames);
                });
        });

        it('test redirection to equality page when selecting no and applicant is sole executor', (done) => {
            sessionData.executors.list = [{'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true}];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {executorsNamed: 'optionNo'};
                    testWrapper.testRedirect(done, data, expectedNextUrlForEquality);
                });
        });

        it('test redirection to any executors died page when selecting no with additional executors', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {executorsNamed: 'optionNo'};
                    testWrapper.testRedirect(done, data, expectedNextUrlForAnyExecutorsDied);
                });
        });

        it('test correct content loaded on the page when lead applicant does not have an alias', (done) => {
            const contentToExclude = ['titleWithCodicil', 'hintTextWithCodicil', 'questionCheckYourAnswer'];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.testContent(done, {}, contentToExclude);
                });
        });

        it('test correct content loaded on the page when lead applicant does have an alias', (done) => {
            const contentToExclude = ['titleWithCodicil', 'hintTextWithCodicil', 'questionCheckYourAnswer'];
            sessionData.executors.list[0].fullName = 'Fred Exec One';
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.testContent(done, {}, contentToExclude);
                });
        });

        it('test required error displayed when no answer selected after previous yes answer was saved', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const savedAnswer = {
                        executorsNamed: 'optionYes',
                        executorName: ['Fred Exec One', 'Jeff Exec Two']
                    };
                    testWrapper.agent.post('/prepare-session/executorsnamed')
                        .send(savedAnswer)
                        .end(() => {
                            const data = {};
                            testWrapper.testErrors(done, data, 'required');
                        });
                });
        });

        it('test save and close with no answer redirects to task list and preserves saved executor details', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const savedAnswer = {
                        executorsNamed: 'optionYes',
                        executorName: ['Fred Exec One', 'Jeff Exec Two']
                    };
                    testWrapper.agent.post('/prepare-session/executorsnamed')
                        .send(savedAnswer)
                        .end(() => {
                            testWrapper.agent.post('/executors-named')
                                .type('form')
                                .send({isSaveAndClose: 'true'})
                                .expect('location', expectedNextUrlForTaskList)
                                .expect(302)
                                .end(err => {
                                    if (err) {
                                        done(err);
                                        return;
                                    }
                                    testWrapper.agent.get('/executors-named')
                                        .expect('Content-type', /html/)
                                        .end((getErr, response) => {
                                            if (getErr) {
                                                done(getErr);
                                                return;
                                            }
                                            if (!response.text.includes('Bobby Applicant') ||
                                                !response.text.includes('Jeff Exec Two')) {
                                                done(new Error('Expected saved executor details to remain visible'));
                                                return;
                                            }
                                            done();
                                        });
                                });
                        });
                });
        });

        it('test required error displayed for required data', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {};
                    testWrapper.testErrors(done, data, 'required');
                });
        });
    });
});
