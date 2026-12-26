const util = require("util")
import { Template } from "aws-cdk-lib/assertions";
import * as cdk from "aws-cdk-lib";
import {
 PublicSubdomainProps,
  PublicSubdomain,
  CommonStackProps
} from "../../../src";


describe("SubdomainsStack", () => {
  test("synthesizes the way we expect", () => {
    const app = new cdk.App();

    const baseProps: CommonStackProps = {
      crossRegionReferences: true,
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "us-east-1", account: "123456", domain: {
        name: "site.com"
      } }
    }
    const testStack = new cdk.Stack(app, "TestStack", baseProps);
    
    const props: PublicSubdomainProps = {
      ...baseProps,
      name: "ui.site.com"
    }

    const publicSubdomain = new PublicSubdomain(testStack, "PublicSubdomain", props);
    const template = Template.fromStack(testStack);

    //console.log(util.inspect(template.toJSON(), {showHidden: false, depth: null, colors: true}))

    template.hasResourceProperties("AWS::Route53::HostedZone", {
      Name: 'ui.site.com.'
    });

    template.hasResourceProperties("AWS::SSM::Parameter", {
      Name: '/abc/uisitecom/hostedZoneId'
    });

    template.hasResourceProperties("AWS::Route53::RecordSet", {
      Name: 'ui.site.com.',
      Type: 'NS'
    });

    template.hasResourceProperties("AWS::CertificateManager::Certificate", {
      DomainName: 'ui.site.com',
      ValidationMethod: 'DNS'
    });

    template.hasResourceProperties("AWS::SSM::Parameter", {
      Name: '/abc/uisitecom/certificateArn'
    });

  });

  test("throws when region is not us-east-1", () => {
    const app = new cdk.App();
    const badProps: PublicSubdomainProps = {
      crossRegionReferences: true,
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "eu-north-1", account: "123456", domain: { name: "site.com" } },
      name: "ui.site.com",
    };
    const testStack = new cdk.Stack(app, "BadRegionStack", badProps);
    expect(() => new PublicSubdomain(testStack, "PublicSubdomain", badProps)).toThrow(
      "region must be: us-east-1"
    );
  });

  test("throws when env.domain is undefined", () => {
    const app = new cdk.App();
    const badProps: PublicSubdomainProps = {
      crossRegionReferences: true,
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "us-east-1", account: "123456" },
      name: "ui.site.com",
    };
    const testStack = new cdk.Stack(app, "NoDomainStack", badProps);
    expect(() => new PublicSubdomain(testStack, "PublicSubdomain", badProps)).toThrow(
      "the root domain must be defined in sytem environment (domain variable)"
    );
  });

  test("throws when crossRegionReferences is false or undefined", () => {
    const app = new cdk.App();
    const falseProps: PublicSubdomainProps = {
      crossRegionReferences: false,
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "us-east-1", account: "123456", domain: { name: "site.com" } },
      name: "ui.site.com",
    };
    const stackFalse = new cdk.Stack(app, "StackFalse", falseProps);
    expect(() => new PublicSubdomain(stackFalse, "PublicSubdomain", falseProps)).toThrow(
      "please allow crossRegionReferences"
    );

    const undefProps: PublicSubdomainProps = {
      organisation: "corp",
      department: "main",
      solution: "abc",
      env: { name: "dev", region: "us-east-1", account: "123456", domain: { name: "site.com" } },
      name: "ui.site.com",
    };
    const stackUndef = new cdk.Stack(app, "StackUndef", undefProps);
    expect(() => new PublicSubdomain(stackUndef, "PublicSubdomain", undefProps)).toThrow(
      "please allow crossRegionReferences"
    );
  });
});