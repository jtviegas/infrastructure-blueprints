import { Capture, Match, Template } from "aws-cdk-lib/assertions";
import * as cdk from "aws-cdk-lib";
import { BaseConstructs, BaseConstructsProps, capitalizeFirstLetter, CommonStackProps, deriveAffix, deriveOutput, deriveParameter, deriveParameterPrefix, deriveResourceAffix, deriveResourceName, removeLeadingSlash, removeNonTextChars } from "../../../src";

const props: BaseConstructsProps = {
  organisation: "corp",
  department: "main",
  solution: "abc",
  env: { name: "dev", region: "eu-north-1", account: "123456" },
  stackName: "TestStack",
  keyAlias: "alias/CommonKey",
  withVpc: true
}

describe("BaseConstructsStack", () => {
  test("constains the required constructs", () => {
    const app = new cdk.App();
    const testStack = new cdk.Stack(app, "TestStack", props);

    const base = new BaseConstructs(testStack, "BaseConstructs", props)
    const template = Template.fromStack(testStack);
    console.log("%o", template.toJSON())

    template.hasResourceProperties("AWS::Logs::LogGroup", {
      LogGroupName: 'abc-eunorth1-base'
    });

    template.hasResourceProperties("AWS::S3::Bucket", {
      BucketName: 'abc-eunorth1-base-logs'
    });

    template.hasResourceProperties("AWS::IAM::Role", {
      RoleName: 'abc-eunorth1-base'
    });

    template.hasResourceProperties("AWS::EC2::VPC", {
      Tags: [ { Key: 'Name', Value: 'abc-eunorth1-base' } ]
    });

  });

  test("omits VPC when withVpc is false", () => {
    const app = new cdk.App();
    const noVpcProps = { ...props, withVpc: false };
    const testStack = new cdk.Stack(app, "TestStackNoVpc", noVpcProps);

    const base = new BaseConstructs(testStack, "BaseConstructs", noVpcProps);
    expect(base.vpc).toBeUndefined();

    const template = Template.fromStack(testStack);
    template.resourceCountIs("AWS::EC2::VPC", 0);
  });

  test("fromProps resolves constructs with and without vpcId", () => {
    const app = new cdk.App();
    const stack1 = new cdk.Stack(app, "LookupStackWithVpc", {
      env: { account: "123456", region: "eu-north-1" },
    });

    const withVpc = BaseConstructs.fromProps(stack1, "WithVpc", {
      keyAlias: "alias/CommonKey",
      logGroupArn: "arn:aws:logs:eu-north-1:123456:log-group:test",
      logsBucketArn: "arn:aws:s3:::test-logs-bucket",
      roleArn: "arn:aws:iam::123456:role/test-role",
      vpcId: "vpc-123456",
    });
    expect(withVpc.vpc).toBeDefined();

    const stack2 = new cdk.Stack(app, "LookupStackWithoutVpc", {
      env: { account: "123456", region: "eu-north-1" },
    });

    const withoutVpc = BaseConstructs.fromProps(stack2, "WithoutVpc", {
      keyAlias: "alias/CommonKey2",
      logGroupArn: "arn:aws:logs:eu-north-1:123456:log-group:test2",
      logsBucketArn: "arn:aws:s3:::test-logs-bucket-2",
      roleArn: "arn:aws:iam::123456:role/test-role-2",
      vpcId: undefined,
    });
    expect(withoutVpc.vpc).toBeUndefined();
  });
});



