import * as cdk from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { CLOUDFRONT_PREFIX_LIST } from "../../../src";
import { PrefixListIpFinder } from "../../../src/commons/prefixListIpFinder";

describe("PrefixListIpFinder", () => {
  test("synthesizes custom resource and returns cidrs", () => {
    const app = new cdk.App();
    const stack = new cdk.Stack(app, "TestStack");
    const finder = new PrefixListIpFinder(stack, "IpFinder", {
      prefixListId: CLOUDFRONT_PREFIX_LIST,
    });

    const cidrs = finder.getCidrs();
    expect(cidrs).toBeDefined();

    const template = Template.fromStack(stack);
    template.hasResourceProperties("Custom::AWS", {
      Create: Match.stringLikeRegexp("getManagedPrefixListEntries"),
    });
    template.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: "ec2:GetManagedPrefixListEntries",
            Effect: "Allow",
            Resource: "*",
          }),
        ]),
      },
    });
  });
});
